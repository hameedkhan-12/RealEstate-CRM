import {
  Body, Controller, createParamDecorator, Get, HttpCode, Inject, Injectable, Post, Req, Res,
  SetMetadata, type CanActivate, type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { z } from 'zod';

import { CONFIG, type Config } from '../config/config.js';
import type { Member } from '../twenty/types.js';
import { parse } from '../validate.js';
import { AuthService } from './auth.service.js';

const COOKIE = 'crm_session';
type SignedIn = Request & { member: Member };

const PUBLIC = 'public';
export const Public = () => SetMetadata(PUBLIC, true);
export const Me = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<SignedIn>().member,
);

// Applied to every route; opt out with @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.get(PUBLIC, context.getHandler())) return true;
    const request = context.switchToHttp().getRequest<SignedIn>();
    request.member = await this.auth.memberFor(request.cookies?.[COOKIE]);
    return true;
  }
}

const credentials = z.object({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(500),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digits').optional(),
});

@Controller('api')
export class AuthController {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  @Public()
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { email, password, code } = parse(credentials, body);
    const { token, member } = await this.auth.login(email, password, request.ip ?? 'unknown', code);
    response.cookie(COOKIE, token, {
      ...this.cookie(),
      maxAge: this.config.SESSION_HOURS * 3_600_000,
    });
    return member;
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(request.cookies?.[COOKIE]);
    response.clearCookie(COOKIE, this.cookie());
  }

  @Get('me')
  me(@Me() me: Member) {
    return me;
  }

  // SameSite=strict keeps other websites from acting as the signed-in agent.
  private cookie() {
    return { httpOnly: true, sameSite: 'strict', secure: this.config.COOKIE_SECURE, path: '/' } as const;
  }
}
