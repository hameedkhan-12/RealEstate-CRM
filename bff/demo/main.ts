// The sales app with test data, without Docker or Twenty: npm run demo
// Everything is kept in memory, so stopping it throws all changes away.
import 'reflect-metadata';

import { networkInterfaces } from 'node:os';

import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import webpush from 'web-push';

import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/config.js';
import { PaymentsService } from '../src/payments/payments.service.js';
import { ReservationsService } from '../src/reservations/reservations.service.js';
import { DemoTwenty, fill, fillReservations, PASSWORD } from './data.js';

const PORT = process.env.PORT ?? '4000';
const DB_PORT = Number(process.env.DEMO_DB_PORT ?? 5439);

const postgres = await PGlite.create();
const socket = new PGLiteSocketServer({ db: postgres, port: DB_PORT, host: '127.0.0.1' });
await socket.start();

// Settings are fixed here, so the demo can never reach a real Twenty or database.
const { publicKey, privateKey } = webpush.generateVAPIDKeys();
const config = loadConfig({
  PORT, DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
  TWENTY_URL: 'http://demo.invalid', TWENTY_API_KEY: 'demo', COOKIE_SECURE: 'false', STATIC_DIR: '../mobile/dist',
  VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: 'https://demo.invalid',
});
const twenty = new DemoTwenty();
const data = fill(twenty);
const { app, db, sync, reminders } = await createApp(config, twenty);
db.pool.options.max = 1; // the built-in database has a single session
await fillReservations(app.get(ReservationsService), app.get(PaymentsService), data);
await sync.runOnce();
await app.listen(config.PORT);
sync.start();
reminders.start();

const wifi = Object.values(networkInterfaces()).flat()
  .filter((n) => n?.family === 'IPv4' && !n.internal && n.address.startsWith('192.168.'))
  .map((n) => `  phone     http://${n!.address}:${PORT}  (same Wi-Fi)\n`);
console.log(`
Demo with test data is running. Press Ctrl+C to stop; changes are not kept.
  this PC   http://localhost:${PORT}
${wifi.join('')}
Sign in (password for all: ${PASSWORD})
  ali@demo.test       agent
  sara@demo.test      agent
  manager@demo.test   manager
`);
