import 'reflect-metadata';

import { createApp } from './app.js';
import { loadConfig } from './config/config.js';

const config = loadConfig(process.env);
const { app, sync, reminders } = await createApp(config);
await app.listen(config.PORT);
sync.start();
reminders.start();
