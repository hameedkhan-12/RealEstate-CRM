import { Inject, Injectable, Logger } from '@nestjs/common';

import { Db, type Queryable } from '../db/db.js';
import { TWENTY, type Twenty, type UnitStatus } from '../twenty/types.js';
import { UnitsCache } from '../units/units.cache.js';

const IDLE_MS = 5_000;
const BATCH = 20;

type Row = {
  id: string;
  version: number;
  status: string;
  unit_id: string;
  unit_name: string;
  lead_id: string | null;
  person_id: string | null;
  creates_person: boolean;
  buyer_name: string | null;
  buyer_phone: string | null;
  token_amount_micros: string | null;
  total_price_micros: string | null;
  booking_date: string | null;
};

const BOOKING_STATUS: Record<string, 'TOKEN_RECEIVED' | 'CONFIRMED' | 'CANCELLED'> = {
  PENDING: 'TOKEN_RECEIVED',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
};

// Copies reservations to Twenty in the background, so an agent's tap never
// waits for the CRM and nothing is lost while the CRM is down. Every step can
// be repeated safely; failures are retried with growing pauses.
@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | null = null;
  private again = false;
  private stopped = true;

  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(UnitsCache) private readonly units: UnitsCache,
  ) {}

  start() {
    this.stopped = false;
    this.wake();
  }

  wake() {
    if (this.stopped) return;
    if (this.running) {
      this.again = true;
      return;
    }
    clearTimeout(this.timer);
    this.running = this.runOnce()
      .catch((e: Error) => this.logger.error(`Sync round failed: ${e.message}`))
      .finally(() => {
        this.running = null;
        if (this.stopped) return;
        if (this.again) {
          this.again = false;
          this.wake();
        } else {
          this.timer = setTimeout(() => this.wake(), IDLE_MS);
        }
      });
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  async runOnce(): Promise<void> {
    await this.db.tx((c) => this.expireHolds(c));
    const { rows } = await this.db.pool.query<{ id: string }>(
      `SELECT id FROM reservation WHERE synced_version < version AND next_sync_at <= now()
       ORDER BY next_sync_at LIMIT ${BATCH}`,
    );
    for (const { id } of rows) await this.syncOne(id);
  }

  async expireHolds(c: Queryable, unitId: string | null = null): Promise<void> {
    await c.query(
      `WITH expired AS (
         UPDATE reservation SET status = 'EXPIRED', updated_at = now(), version = version + 1,
           sync_attempts = 0, next_sync_at = now()
         WHERE status = 'HELD' AND hold_expires_at <= now() AND ($1::uuid IS NULL OR unit_id = $1)
         RETURNING id)
       INSERT INTO reservation_event (reservation_id, status, actor)
       SELECT id, 'EXPIRED', 'system' FROM expired`,
      [unitId],
    );
  }

  private async syncOne(id: string): Promise<void> {
    // The lock stops two BFF copies from writing the same unit out of order.
    const client = await this.db.pool.connect();
    let lock: string | undefined;
    let broken = false;
    try {
      const { rows } = await client.query<Row>(
        `SELECT *, to_char(booked_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS booking_date
         FROM reservation WHERE id = $1`, [id],
      );
      lock = `unit:${rows[0]!.unit_id}`;
      await client.query('SELECT pg_advisory_lock(hashtext($1))', [lock]);
      // Read again: it may have changed while waiting for the lock.
      const fresh = await client.query<Row>(
        `SELECT *, to_char(booked_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS booking_date
         FROM reservation WHERE id = $1 AND synced_version < version`, [id],
      );
      const row = fresh.rows[0];
      if (!row) return;
      try {
        await this.copyBooking(row);
        await this.copyUnit(client, row.unit_id);
        await client.query(
          `UPDATE reservation SET synced_version = $2, sync_attempts = 0, sync_error = NULL WHERE id = $1`,
          [id, row.version],
        );
      } catch (error) {
        const message = (error as Error).message.slice(0, 500);
        this.logger.warn(`Reservation ${id} not copied to Twenty yet: ${message}`);
        await client.query(
          `UPDATE reservation SET sync_attempts = sync_attempts + 1, sync_error = $2,
             next_sync_at = now() + least(600, 5 * power(2, least(sync_attempts, 10))) * interval '1 second'
           WHERE id = $1`,
          [id, message],
        );
      }
    } catch (error) {
      broken = true;
      throw error;
    } finally {
      if (lock && !broken) {
        await client.query('SELECT pg_advisory_unlock(hashtext($1))', [lock]).catch(() => {
          broken = true;
        });
      }
      // Closing the connection also frees the lock.
      client.release(broken);
    }
  }

  private async copyBooking(row: Row): Promise<void> {
    const status = BOOKING_STATUS[row.status];
    if (!status) return; // holds live on the unit only
    if (row.creates_person) {
      await this.twenty.savePerson({ id: row.person_id!, name: row.buyer_name!, phone: row.buyer_phone! });
    }
    await this.twenty.saveBooking({
      id: row.id,
      name: `${row.unit_name} – ${row.buyer_name}`,
      bookingDate: row.booking_date!,
      status,
      tokenAmountMicros: Number(row.token_amount_micros),
      totalPriceMicros: Number(row.total_price_micros),
      unitId: row.unit_id,
      leadId: row.lead_id,
      personId: row.person_id!,
    });
  }

  private async copyUnit(c: Queryable, unitId: string): Promise<void> {
    const unit = await this.twenty.getUnit(unitId);
    // Deleted, sold or blocked by the office: not ours to change.
    if (!unit || unit.status === 'SOLD' || unit.status === 'BLOCKED') return;
    const { rows } = await c.query<{ status: string; hold_expires_at: Date }>(
      `SELECT status, hold_expires_at FROM reservation
       WHERE unit_id = $1 AND status IN ('HELD','PENDING','CONFIRMED')`, [unitId],
    );
    const active = rows[0];
    const status: UnitStatus = !active ? 'AVAILABLE' : active.status === 'HELD' ? 'HELD' : 'BOOKED';
    await this.twenty.setUnitStatus(unitId, status, status === 'HELD' ? active!.hold_expires_at : null);
    this.units.clear();
  }
}
