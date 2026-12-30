import { Body, Controller, Delete, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import type { Member } from '../twenty/types.js';
import { parse } from '../validate.js';
import { NotifyService } from './notify.service.js';

// The server posts to this address, so only real push services are accepted.
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const endpoint = z.string().max(1000).refine((value) => {
  const url = URL.canParse(value) ? new URL(value) : null;
  return url?.protocol === 'https:' && !url.port && PUSH_HOSTS.test(url.hostname);
}, 'This browser is not supported');
const key = z.string().regex(/^[\w-]{10,200}={0,2}$/);
const subscription = z.object({ endpoint, keys: z.object({ p256dh: key, auth: key }) });

@Controller('api/notifications')
export class NotifyController {
  constructor(@Inject(NotifyService) private readonly notify: NotifyService) {}

  // publicKey is null when notifications are not set up on this server.
  @Get()
  settings() {
    return { publicKey: this.notify.publicKey };
  }

  @Post()
  @HttpCode(204)
  subscribe(@Me() me: Member, @Body() body: unknown) {
    return this.notify.subscribe(me, parse(subscription, body));
  }

  @Delete()
  @HttpCode(204)
  unsubscribe(@Me() me: Member, @Body() body: unknown) {
    return this.notify.unsubscribe(me, parse(z.object({ endpoint }), body).endpoint);
  }
}
