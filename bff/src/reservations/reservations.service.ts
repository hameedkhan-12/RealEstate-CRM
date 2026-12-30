import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { CONFIG, type Config } from '../config/config.js';
import { Db, type Queryable } from '../db/db.js';
import { errors } from '../errors.js';
import { NotifyService } from '../notify/notify.service.js';
import { SyncService } from '../sync/sync.service.js';
import { TWENTY, type Lead, type Member, type Twenty } from '../twenty/types.js';
import { COLUMNS, isActive, MICROS, unitStatus, type Reservation, type ReservationStatus } from './reservation.js';

export type BookingDetails = {
  buyerName: string;
  buyerPhone: string;
  tokenAmount: number;
  totalPrice: number;
  leadId?: string | undefined;
};

const isUniqueViolation = (e: unknown) =>
  (e as { code?: string; constraint?: string }).constraint === 'reservation_one_active_per_unit';

@Injectable()
export class ReservationsService {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    @Inject(Db) private readonly db: Db,
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(SyncService) private readonly sync: SyncService,
    @Inject(NotifyService) private readonly notify: NotifyService,
  ) {}

  // Agents see their own; managers see everyone's.
  async list(me: Member): Promise<Reservation[]> {
    const { rows } = await this.db.pool.query<Reservation>(
      `SELECT ${COLUMNS} FROM reservation
       WHERE ($1::uuid IS NULL OR agent_id = $1)
       ORDER BY (status IN ('HELD','PENDING')) DESC, created_at DESC LIMIT 200`,
      [me.role === 'MANAGER' ? null : me.id],
    );
    return rows;
  }

  async hold(me: Member, unitId: string): Promise<Reservation> {
    const unit = await this.twenty.getUnit(unitId);
    if (!unit) throw errors.notFound('Unit');

    try {
      const held = await this.db.tx(async (c) => {
        // One hold at a time per agent, so parallel taps can't beat the limit.
        await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`agent:${me.id}`]);
        await this.sync.expireHolds(c, unitId);

        const latest = await this.latest(c, unitId);
        if (latest && isActive(latest.status)) {
          // A repeated tap or a retry on a bad connection is not an error.
          if (latest.status === 'HELD' && latest.agentId === me.id) return latest;
          throw errors.unitTaken();
        }
        if (unitStatus(unit.status, latest) !== 'AVAILABLE') throw errors.unitUnavailable();

        const { rows } = await c.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM reservation
           WHERE agent_id = $1 AND status = 'HELD' AND hold_expires_at > now()`,
          [me.id],
        );
        if (rows[0]!.n >= this.config.MAX_HOLDS_PER_AGENT) {
          throw errors.holdLimit(this.config.MAX_HOLDS_PER_AGENT);
        }

        const inserted = await c.query<Reservation>(
          `INSERT INTO reservation (unit_id, unit_name, status, agent_id, agent_name, hold_expires_at)
           VALUES ($1, $2, 'HELD', $3, $4, now() + $5 * interval '1 hour')
           RETURNING ${COLUMNS}`,
          [unit.id, unit.name, me.id, me.name, this.config.HOLD_HOURS],
        );
        await this.log(c, inserted.rows[0]!, me);
        return inserted.rows[0]!;
      });
      this.sync.wake();
      return held;
    } catch (error) {
      // Two agents at the same instant: the database lets exactly one in.
      if (isUniqueViolation(error)) throw errors.unitTaken();
      throw error;
    }
  }

  async book(me: Member, id: string, details: BookingDetails): Promise<Reservation> {
    if (details.tokenAmount > details.totalPrice) {
      throw errors.invalid('The token amount is higher than the total price.');
    }
    const lead = details.leadId ? await this.leadFor(me, details.leadId) : null;

    return this.change(me, id, async (c, current) => {
      if (current.agentId !== me.id && me.role !== 'MANAGER') throw errors.notFound('Hold');
      if (current.status === 'PENDING') return null; // retry of a request that worked
      if (current.status === 'EXPIRED') throw errors.holdExpired();
      if (current.status !== 'HELD') throw errors.wrongState('This unit is no longer on hold.');
      const { rows } = await c.query<Reservation>(
        `UPDATE reservation SET status = 'PENDING', booked_at = now(), buyer_name = $2,
           buyer_phone = $3, token_amount_micros = $4::bigint * ${MICROS},
           total_price_micros = $5::bigint * ${MICROS}, lead_id = $6, person_id = $7,
           creates_person = $8, updated_at = now(), version = version + 1,
           sync_attempts = 0, next_sync_at = now()
         WHERE id = $1 RETURNING ${COLUMNS}`,
        [
          id, details.buyerName, details.buyerPhone, details.tokenAmount, details.totalPrice,
          lead?.id ?? null, lead?.person?.id ?? randomUUID(), !lead?.person,
        ],
      );
      return rows[0]!;
    });
  }

  release(me: Member, id: string): Promise<Reservation> {
    return this.change(me, id, async (c, current) => {
      if (current.agentId !== me.id && me.role !== 'MANAGER') throw errors.notFound('Hold');
      if (current.status === 'RELEASED' || current.status === 'EXPIRED') return null;
      if (current.status !== 'HELD') {
        throw errors.wrongState('This is already a booking. Ask a manager to cancel it.');
      }
      return this.setStatus(c, id, 'RELEASED', me);
    });
  }

  confirm(me: Member, id: string): Promise<Reservation> {
    this.managersOnly(me);
    return this.change(me, id, async (c, current) => {
      if (current.status === 'CONFIRMED') return null;
      if (current.status !== 'PENDING') {
        throw errors.wrongState('Only a booking waiting for approval can be confirmed.');
      }
      return this.setStatus(c, id, 'CONFIRMED', me);
    });
  }

  cancel(me: Member, id: string, reason: string): Promise<Reservation> {
    this.managersOnly(me);
    return this.change(me, id, async (c, current) => {
      if (current.status === 'CANCELLED') return null;
      if (current.status !== 'PENDING' && current.status !== 'CONFIRMED') {
        throw errors.wrongState('This is not an active booking.');
      }
      return this.setStatus(c, id, 'CANCELLED', me, reason);
    });
  }

  // Locks the reservation, applies one step, records who did it. The step
  // returns null when there is nothing left to do.
  private async change(
    me: Member,
    id: string,
    step: (c: PoolClient, current: Reservation) => Promise<Reservation | null>,
  ): Promise<Reservation> {
    let news: Reservation | null = null;
    const result = await this.db.tx(async (c) => {
      const { rows } = await c.query<Reservation>(
        `SELECT ${COLUMNS} FROM reservation WHERE id = $1 FOR UPDATE`, [id],
      );
      const current = rows[0];
      if (!current) throw errors.notFound('Reservation');
      const changed = await step(c, current);
      news = changed;
      if (changed) await this.log(c, changed, me);
      return changed ?? current;
    });
    this.sync.wake();
    if (news) this.announce(me, news);
    return result;
  }

  private announce(me: Member, r: Reservation) {
    if (r.status === 'PENDING') {
      void this.notify.toManagers(me.id, {
        title: `${r.unitName}: booking to approve`, body: `${r.agentName} · ${r.buyerName}`, tab: 'bookings',
      });
    } else if (r.agentId !== me.id) {
      const text = { CONFIRMED: 'booking confirmed', CANCELLED: 'booking cancelled', RELEASED: 'hold released' }[r.status as string];
      if (text) {
        void this.notify.toMember(r.agentId, {
          title: `${r.unitName}: ${text}`, body: r.cancelReason ?? `By ${me.name}`, tab: 'bookings',
        });
      }
    }
  }

  private async setStatus(
    c: Queryable, id: string, status: ReservationStatus, me: Member, reason: string | null = null,
  ): Promise<Reservation> {
    const { rows } = await c.query<Reservation>(
      `UPDATE reservation SET status = $2, decided_by = $3, cancel_reason = $4,
         updated_at = now(), version = version + 1, sync_attempts = 0, next_sync_at = now()
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, status, me.name, reason],
    );
    return rows[0]!;
  }

  private async latest(c: Queryable, unitId: string): Promise<Reservation | undefined> {
    const { rows } = await c.query<Reservation>(
      `SELECT ${COLUMNS} FROM reservation WHERE unit_id = $1
       ORDER BY (status IN ('HELD','PENDING','CONFIRMED')) DESC, created_at DESC LIMIT 1`,
      [unitId],
    );
    return rows[0];
  }

  private async leadFor(me: Member, leadId: string): Promise<Lead> {
    const lead = await this.twenty.getLead(leadId);
    if (!lead || (me.role !== 'MANAGER' && lead.owner?.id !== me.id)) throw errors.notFound('Lead');
    return lead;
  }

  private managersOnly(me: Member) {
    if (me.role !== 'MANAGER') throw errors.forbidden('Only a sales manager can do that.');
  }

  private async log(c: Queryable, r: Reservation, me: Member) {
    await c.query('INSERT INTO reservation_event (reservation_id, status, actor) VALUES ($1, $2, $3)', [
      r.id, r.status, me.name,
    ]);
  }
}
