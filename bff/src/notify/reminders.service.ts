import { Inject, Injectable, Logger } from '@nestjs/common';

import { Db } from '../db/db.js';
import { TWENTY, type Twenty } from '../twenty/types.js';
import { NotifyService, type Message } from './notify.service.js';

const EVERY_MS = 5 * 60_000;
const HOUR_MS = 3_600_000;

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit', hour12: true });

// Reminds agents of follow-ups that are due, visits within the hour, and holds
// that run out within two hours.
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | null = null;

  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(NotifyService) private readonly notify: NotifyService,
  ) {}

  start() {
    const round = () => {
      this.running ??= this.runOnce()
        .catch((e: Error) => this.logger.warn(`Reminders skipped this time: ${e.message}`))
        .finally(() => { this.running = null; });
    };
    round();
    this.timer = setInterval(round, EVERY_MS);
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  async runOnce(now = Date.now()): Promise<void> {
    // Nobody to remind: don't spend Twenty's API allowance.
    if (!(await this.notify.anyone())) return;
    await this.db.pool.query(`DELETE FROM reminder_sent WHERE at < now() - interval '60 days'`);

    const { rows: holds } = await this.db.pool.query<{ id: string; agent_id: string; unit_name: string; at: Date }>(
      `SELECT id, agent_id, unit_name, hold_expires_at AS at FROM reservation
       WHERE status = 'HELD' AND hold_expires_at > now() AND hold_expires_at < now() + interval '2 hours'`);
    for (const h of holds) {
      await this.once(`hold:${h.id}`, h.agent_id, {
        title: `${h.unit_name}: hold ends at ${clock(h.at.toISOString())}`, body: 'Book the unit or it is released.', tab: 'bookings',
      });
    }

    const [leads, visits] = await Promise.all([
      this.twenty.listOpenLeads(null), this.twenty.listVisits(null, new Date(now)),
    ]);
    for (const l of leads) {
      const at = Date.parse(l.nextFollowUpAt ?? '');
      // Not older ones: after an outage nobody wants a flood.
      if (!l.owner || !(at <= now && at > now - 2 * HOUR_MS)) continue;
      await this.once(`follow-up:${l.id}:${at}`, l.owner.id, {
        title: `Follow up with ${l.person?.name || l.name}`, body: `Planned for ${clock(l.nextFollowUpAt!)}`, tab: 'leads',
      });
    }
    for (const v of visits) {
      const at = Date.parse(v.scheduledAt ?? '');
      if (!v.agent || v.status !== 'SCHEDULED' || !(at > now && at <= now + HOUR_MS)) continue;
      await this.once(`visit:${v.id}:${at}`, v.agent.id, {
        title: `Site visit at ${clock(v.scheduledAt!)}`,
        body: [v.person?.name ?? v.lead?.name, v.project?.name].filter(Boolean).join(' · '), tab: 'visits',
      });
    }
  }

  private async once(key: string, memberId: string, message: Message): Promise<void> {
    const { rows } = await this.db.pool.query(
      'INSERT INTO reminder_sent (key) VALUES ($1) ON CONFLICT DO NOTHING RETURNING key', [key]);
    if (rows.length) await this.notify.toMember(memberId, message);
  }
}
