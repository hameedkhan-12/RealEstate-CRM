import { Inject, Injectable } from '@nestjs/common';

import { Db, type Queryable } from '../db/db.js';
import { errors } from '../errors.js';
import { MICROS } from '../reservations/reservation.js';
import { monthsFrom, today } from '../time.js';
import type { Member } from '../twenty/types.js';

export const METHODS = ['CASH', 'BANK_TRANSFER', 'CHEQUE', 'PAY_ORDER', 'ONLINE'] as const;

export type Installment = { label: string; dueOn: string; amount: number };
export type NewPayment = { id: string; amount: number; paidOn: string; method: string; reference: string };
export type Statement = {
  reservationId: string;
  total: number;
  token: number;
  received: number; // token included
  balance: number;
  overdue: number;
  installments: (Installment & { seq: number; paid: number; status: 'PAID' | 'OVERDUE' | 'DUE' })[];
  payments: (NewPayment & { recordedBy: string; voidReason: string | null })[];
};
export type Overdue = {
  reservationId: string; unitName: string; buyerName: string; buyerPhone: string; agentName: string; amount: number; since: string;
};

type Booking = { id: string; status: string; agent_id: string; total: number; token: number };
const RUPEES = (column: string) => `((${column}) / ${MICROS})::float8`;

// Payment plans and money received. Kept here next to the booking they belong
// to. Payments fill the installments in order, oldest first.
@Injectable()
export class PaymentsService {
  constructor(@Inject(Db) private readonly db: Db) {}

  async statement(me: Member, id: string): Promise<Statement> {
    return this.read(this.db.pool, await this.booking(this.db.pool, me, id));
  }

  // Replaces the whole plan. Payments already received stay and are spread
  // over the new installments.
  setPlan(me: Member, id: string, plan: Installment[]): Promise<Statement> {
    return this.change(me, id, async (c, booking) => {
      const due = booking.total - booking.token;
      const sum = plan.reduce((n, i) => n + i.amount, 0);
      if (sum !== due) {
        throw errors.invalid(`The installments add up to Rs ${sum.toLocaleString('en-PK')}, but Rs ${due.toLocaleString('en-PK')} is due after the token.`);
      }
      const sorted = [...plan].sort((a, b) => a.dueOn.localeCompare(b.dueOn));
      await c.query('DELETE FROM installment WHERE reservation_id = $1', [id]);
      for (const [seq, i] of sorted.entries()) {
        await c.query(
          `INSERT INTO installment (reservation_id, seq, label, due_on, amount_micros)
           VALUES ($1, $2, $3, $4, $5::bigint * ${MICROS})`,
          [id, seq + 1, i.label, i.dueOn, i.amount],
        );
      }
    });
  }

  record(me: Member, id: string, p: NewPayment): Promise<Statement> {
    return this.change(me, id, async (c, booking) => {
      const { rows } = await c.query<{ reservation_id: string }>('SELECT reservation_id FROM payment WHERE id = $1', [p.id]);
      if (rows[0]) {
        if (rows[0].reservation_id !== id) throw errors.notFound('Payment');
        return; // retry of a request that worked
      }
      const { balance } = await this.read(c, booking);
      if (p.amount > balance) throw errors.invalid(`Only Rs ${balance.toLocaleString('en-PK')} is still to be paid.`);
      await c.query(
        `INSERT INTO payment (id, reservation_id, amount_micros, paid_on, method, reference, recorded_by)
         VALUES ($1, $2, $3::bigint * ${MICROS}, $4, $5, $6, $7)`,
        [p.id, id, p.amount, p.paidOn, p.method, p.reference, me.name],
      );
    });
  }

  void(me: Member, id: string, paymentId: string, reason: string): Promise<Statement> {
    return this.change(me, id, async (c) => {
      const { rows } = await c.query(
        `UPDATE payment SET voided_at = coalesce(voided_at, now()), voided_by = coalesce(voided_by, $3),
           void_reason = coalesce(void_reason, $4)
         WHERE id = $1 AND reservation_id = $2 RETURNING id`, [paymentId, id, me.name, reason]);
      if (!rows.length) throw errors.notFound('Payment');
    });
  }

  // Bookings behind on their plan; an agent's own, or everyone's for managers.
  async overdue(me: Member): Promise<Overdue[]> {
    const { rows } = await this.db.pool.query<Overdue>(
      `SELECT r.id AS "reservationId", r.unit_name AS "unitName", r.buyer_name AS "buyerName",
         r.buyer_phone AS "buyerPhone", r.agent_name AS "agentName",
         ${RUPEES('d.due - coalesce(p.paid, 0)')} AS amount, to_char(u.since, 'YYYY-MM-DD') AS since
       FROM reservation r
       JOIN LATERAL (SELECT sum(amount_micros) AS due FROM installment
         WHERE reservation_id = r.id AND due_on < $2::date) d ON true
       LEFT JOIN LATERAL (SELECT sum(amount_micros) AS paid FROM payment
         WHERE reservation_id = r.id AND voided_at IS NULL) p ON true
       JOIN LATERAL (SELECT min(due_on) AS since FROM (
         SELECT due_on, sum(amount_micros) OVER (ORDER BY seq) AS upto FROM installment WHERE reservation_id = r.id
       ) s WHERE upto > coalesce(p.paid, 0)) u ON true
       WHERE r.status = 'CONFIRMED' AND ($1::uuid IS NULL OR r.agent_id = $1) AND d.due > coalesce(p.paid, 0)
       ORDER BY u.since`,
      [me.role === 'MANAGER' ? null : me.id, today()],
    );
    return rows;
  }

  // What is still to come in, by month, starting with this one. Late amounts
  // are left out: overdue() has them.
  async dueByMonth(me: Member, months = 6): Promise<{ month: string; amount: number }[]> {
    const { rows } = await this.db.pool.query<{ month: string; amount: number }>(
      `SELECT to_char(i.due_on, 'YYYY-MM') AS month,
         ${RUPEES('sum(least(i.amount_micros, greatest(i.upto - coalesce(p.paid, 0), 0)))')} AS amount
       FROM (SELECT *, sum(amount_micros) OVER (PARTITION BY reservation_id ORDER BY seq) AS upto FROM installment) i
       JOIN reservation r ON r.id = i.reservation_id
       LEFT JOIN LATERAL (SELECT sum(amount_micros) AS paid FROM payment
         WHERE reservation_id = r.id AND voided_at IS NULL) p ON true
       WHERE r.status = 'CONFIRMED' AND ($1::uuid IS NULL OR r.agent_id = $1) AND i.due_on >= $2::date
       GROUP BY 1`,
      [me.role === 'MANAGER' ? null : me.id, today()],
    );
    const amounts = new Map(rows.map((r) => [r.month, r.amount]));
    return monthsFrom(today(), months).map((month) => ({ month, amount: amounts.get(month) ?? 0 }));
  }

  // The lock makes two payments at the same moment wait for each other.
  private change(me: Member, id: string, step: (c: Queryable, booking: Booking) => Promise<void>): Promise<Statement> {
    if (me.role !== 'MANAGER') throw errors.forbidden('Only a sales manager can do that.');
    return this.db.tx(async (c) => {
      const booking = await this.booking(c, me, id, 'FOR UPDATE');
      if (booking.status !== 'CONFIRMED') throw errors.wrongState('Confirm the booking first.');
      await step(c, booking);
      return this.read(c, booking);
    });
  }

  private async booking(c: Queryable, me: Member, id: string, lock = ''): Promise<Booking> {
    const { rows } = await c.query<Booking>(
      `SELECT id, status, agent_id, ${RUPEES('total_price_micros')} AS total, ${RUPEES('token_amount_micros')} AS token
       FROM reservation WHERE id = $1 AND booked_at IS NOT NULL ${lock}`, [id]);
    const booking = rows[0];
    if (!booking || (me.role !== 'MANAGER' && booking.agent_id !== me.id)) throw errors.notFound('Booking');
    return booking;
  }

  private async read(c: Queryable, { id, total, token }: Booking): Promise<Statement> {
    const { rows: plan } = await c.query<Installment & { seq: number }>(
      `SELECT seq, label, to_char(due_on, 'YYYY-MM-DD') AS "dueOn", ${RUPEES('amount_micros')} AS amount
       FROM installment WHERE reservation_id = $1 ORDER BY seq`, [id]);
    const { rows: payments } = await c.query<Statement['payments'][number]>(
      `SELECT id, ${RUPEES('amount_micros')} AS amount, to_char(paid_on, 'YYYY-MM-DD') AS "paidOn", method, reference,
         recorded_by AS "recordedBy", void_reason AS "voidReason"
       FROM payment WHERE reservation_id = $1 ORDER BY paid_on DESC, created_at DESC`, [id]);
    const paid = payments.reduce((n, p) => n + (p.voidReason === null ? p.amount : 0), 0);
    const day = today();
    let left = paid;
    const installments = plan.map((i) => {
      const covered = Math.min(left, i.amount);
      left -= covered;
      const status = covered === i.amount ? 'PAID' as const : i.dueOn < day ? 'OVERDUE' as const : 'DUE' as const;
      return { ...i, paid: covered, status };
    });
    return {
      reservationId: id, total, token, received: token + paid, balance: total - token - paid,
      overdue: installments.reduce((n, i) => n + (i.status === 'OVERDUE' ? i.amount - i.paid : 0), 0),
      installments, payments,
    };
  }
}
