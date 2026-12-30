import { Inject, Injectable, Logger } from '@nestjs/common';
import webpush from 'web-push';

import { CONFIG, type Config } from '../config/config.js';
import { Db } from '../db/db.js';
import type { Member } from '../twenty/types.js';

export type Message = { title: string; body: string; tab: 'home' | 'units' | 'bookings' | 'leads' | 'visits' };
export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
type Row = { endpoint: string; p256dh: string; auth: string };

// Sends notifications to people's phones. Best effort: a failure is logged and
// never affects the action that caused it.
@Injectable()
export class NotifyService {
  private readonly logger = new Logger(NotifyService.name);
  readonly publicKey: string | null;
  // Replaced in tests.
  deliver = (to: Subscription, text: string): Promise<unknown> =>
    webpush.sendNotification(to, text, { TTL: 4 * 3600, timeout: 10_000, vapidDetails: this.vapid });
  private readonly vapid: { subject: string; publicKey: string; privateKey: string };

  constructor(
    @Inject(CONFIG) config: Config,
    @Inject(Db) private readonly db: Db,
  ) {
    this.publicKey = config.VAPID_PUBLIC_KEY || null;
    this.vapid = {
      subject: config.VAPID_SUBJECT, publicKey: config.VAPID_PUBLIC_KEY, privateKey: config.VAPID_PRIVATE_KEY,
    };
  }

  async subscribe(me: Member, { endpoint, keys }: Subscription): Promise<void> {
    // A shared phone belongs to whoever signed in last.
    await this.db.pool.query(
      `INSERT INTO push_subscription (endpoint, member_id, role, p256dh, auth) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (endpoint) DO UPDATE SET member_id = $2, role = $3, p256dh = $4, auth = $5`,
      [endpoint, me.id, me.role, keys.p256dh, keys.auth],
    );
  }

  async unsubscribe(me: Member, endpoint: string): Promise<void> {
    await this.db.pool.query('DELETE FROM push_subscription WHERE endpoint = $1 AND member_id = $2', [endpoint, me.id]);
  }

  async anyone(): Promise<boolean> {
    if (!this.publicKey) return false;
    return (await this.db.pool.query('SELECT 1 FROM push_subscription LIMIT 1')).rows.length > 0;
  }

  toMember(id: string, message: Message): Promise<void> {
    return this.send('member_id = $1', id, message);
  }

  // Every manager except the one who caused it.
  toManagers(exceptId: string, message: Message): Promise<void> {
    return this.send(`role = 'MANAGER' AND member_id <> $1`, exceptId, message);
  }

  private async send(where: string, id: string, message: Message): Promise<void> {
    if (!this.publicKey) return;
    try {
      const { rows } = await this.db.pool.query<Row>(
        `SELECT endpoint, p256dh, auth FROM push_subscription WHERE ${where}`, [id]);
      const text = JSON.stringify(message);
      await Promise.all(rows.map(({ endpoint, ...keys }) => this.deliver({ endpoint, keys }, text).catch(async (e) => {
        // The person removed the app or blocked notifications.
        if (e.statusCode === 404 || e.statusCode === 410) {
          await this.db.pool.query('DELETE FROM push_subscription WHERE endpoint = $1', [endpoint]);
        } else this.logger.warn(`Notification not delivered: ${e.message}`);
      })));
    } catch (error) {
      this.logger.warn(`Notifications failed: ${(error as Error).message}`);
    }
  }
}
