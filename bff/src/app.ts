import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { Catch, HttpException, Logger, Module, type ArgumentsHost, type DynamicModule, type ExceptionFilter } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';

import { AuthController, AuthGuard } from './auth/auth.http.js';
import { AuthService } from './auth/auth.service.js';
import { CONFIG, type Config } from './config/config.js';
import { Db } from './db/db.js';
import { errors } from './errors.js';
import { HomeController } from './home/home.controller.js';
import { LeadsController } from './leads/leads.controller.js';
import { NotifyController } from './notify/notify.controller.js';
import { NotifyService } from './notify/notify.service.js';
import { RemindersService } from './notify/reminders.service.js';
import { PaymentsController } from './payments/payments.controller.js';
import { PaymentsService } from './payments/payments.service.js';
import { ReservationsController } from './reservations/reservations.controller.js';
import { ReservationsService } from './reservations/reservations.service.js';
import { SyncService } from './sync/sync.service.js';
import { TwentyClient, TwentyError } from './twenty/twenty.client.js';
import { TWENTY, type Twenty } from './twenty/types.js';
import { UnitsCache } from './units/units.cache.js';
import { UnitsController } from './units/units.controller.js';
import { UnitsService } from './units/units.service.js';
import { VisitsController } from './visits/visits.controller.js';

@Module({})
class AppModule {
  static with(config: Config, db: Db, twenty: Twenty): DynamicModule {
    return {
      module: AppModule,
      controllers: [
        AuthController, HomeController, UnitsController, ReservationsController, PaymentsController, LeadsController,
        VisitsController, NotifyController,
      ],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: Db, useValue: db },
        { provide: TWENTY, useValue: twenty },
        { provide: APP_GUARD, useClass: AuthGuard },
        AuthService, UnitsCache, UnitsService, SyncService, ReservationsService, PaymentsService, NotifyService,
        RemindersService,
      ],
    };
  }
}

// Always answers { code, message }. Unexpected errors are logged, not shown.
@Catch()
class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    let shown = error;
    if (error instanceof TwentyError) {
      this.logger.warn(error.message);
      shown = errors.twentyDown();
    }
    if (shown instanceof HttpException) {
      const body = shown.getResponse();
      const known = typeof body === 'object' && 'code' in body;
      response.status(shown.getStatus()).json(known ? body : { code: 'ERROR', message: shown.message });
      return;
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    response.status(500).json({ code: 'ERROR', message: 'Something went wrong. Please try again.' });
  }
}

export const createApp = async (config: Config, twenty: Twenty = new TwentyClient(config)) => {
  const db = new Db(config.DATABASE_URL);
  await db.migrate();
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(config, db, twenty), {
    logger: ['error', 'warn', 'log'],
  });
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  // Plain-http testing on the office network must not be upgraded to https.
  app.use(helmet(config.COOKIE_SECURE ? {} : {
    strictTransportSecurity: false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }));
  app.use('/api', (_: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  if (config.STATIC_DIR) {
    const dir = resolve(config.STATIC_DIR);
    if (!existsSync(join(dir, 'index.html'))) throw new Error(`STATIC_DIR has no index.html: ${dir}`);
    app.use(express.static(dir));
  }
  app.enableShutdownHooks();
  await app.init();
  return { app, db, sync: app.get(SyncService), reminders: app.get(RemindersService) };
};
