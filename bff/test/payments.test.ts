import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { today } from '../src/time.js';
import { start } from './support.js';

let t: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  t = await start();
});
afterAll(() => t.stop());

const day = (offset: number) => today(Date.now() + offset * 86_400_000);
// 10,000,000 with 1,000,000 token: 9,000,000 to pay.
const booked = async (confirm = true) => {
  const [agent, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
  const { body: { id } } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
  await agent.call('POST', `/reservations/${id}/book`, {
    buyerName: 'Test Buyer', buyerPhone: '03000000000', tokenAmount: 1_000_000, totalPrice: 10_000_000,
  });
  if (confirm) await manager.call('POST', `/reservations/${id}/confirm`);
  const url = `/reservations/${id}`;
  return {
    id, agent, manager, url,
    plan: (installments: unknown) => manager.call('PUT', `${url}/plan`, { installments }),
    pay: (amount: number, extra = {}) => manager.call('POST', `${url}/payments`, {
      id: randomUUID(), amount, paidOn: today(), method: 'CASH', ...extra,
    }),
  };
};
const PLAN = [
  { label: 'Second', dueOn: day(-5), amount: 3_000_000 },
  { label: 'First', dueOn: day(-40), amount: 2_000_000 },
  { label: 'Possession', dueOn: day(60), amount: 4_000_000 },
];

describe('a payment plan', () => {
  it('fills installments oldest first and shows what is overdue', async () => {
    const b = await booked();
    expect((await b.plan(PLAN)).body).toMatchObject({ balance: 9_000_000, received: 1_000_000, overdue: 5_000_000 });
    const { body } = await b.pay(2_500_000);
    expect(body.installments.map((i: any) => [i.label, i.paid, i.status])).toEqual([
      ['First', 2_000_000, 'PAID'], ['Second', 500_000, 'OVERDUE'], ['Possession', 0, 'DUE'],
    ]);
    expect(body).toMatchObject({ balance: 6_500_000, overdue: 2_500_000 });
    const home = (await b.agent.call('GET', '/home')).body.overduePayments;
    expect(home).toMatchObject([{ reservationId: b.id, amount: 2_500_000, since: day(-5) }]);
    await b.pay(2_500_000);
    expect((await b.agent.call('GET', '/home')).body.overduePayments).toEqual([]);
  });

  it('shows what is still to come, by month', async () => {
    const b = await booked();
    await b.plan(PLAN);
    await b.pay(6_000_000); // 5,000,000 was late, so 1,000,000 goes to possession
    const { dueByMonth } = (await b.agent.call('GET', '/home')).body;
    expect(dueByMonth).toHaveLength(6);
    expect(dueByMonth[0].month).toBe(today().slice(0, 7));
    expect(dueByMonth.filter((m: any) => m.amount)).toEqual([{ month: day(60).slice(0, 7), amount: 3_000_000 }]);
  });

  it('must add up to what is still due', async () => {
    const b = await booked();
    expect((await b.plan(PLAN.slice(1))).body.message).toMatch(/add up/);
    expect((await b.plan([])).status).toBe(400);
  });

  it('keeps payments when it is replaced', async () => {
    const b = await booked();
    await b.plan(PLAN);
    await b.pay(1_000_000);
    const { body } = await b.plan([{ label: 'All', dueOn: day(10), amount: 9_000_000 }]);
    expect(body).toMatchObject({ balance: 8_000_000, overdue: 0, installments: [{ paid: 1_000_000 }] });
  });

  it('waits for the booking to be confirmed', async () => {
    const b = await booked(false);
    expect((await b.plan(PLAN)).body.code).toBe('WRONG_STATE');
    expect((await b.pay(1)).body.code).toBe('WRONG_STATE');
  });
});

describe('payments', () => {
  it('are recorded once when the form is sent twice', async () => {
    const b = await booked();
    const id = randomUUID();
    await Promise.all([b.pay(100, { id }), b.pay(100, { id })]);
    expect((await b.pay(100, { id })).body.payments).toHaveLength(1);
    const other = await booked();
    expect((await other.pay(100, { id })).status).toBe(404);
  });

  it('can never exceed the balance, even at the same moment', async () => {
    const b = await booked();
    const results = await Promise.all(Array.from({ length: 5 }, () => b.pay(4_000_000)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(2);
    expect((await b.agent.call('GET', `${b.url}/payments`)).body.balance).toBe(1_000_000);
  });

  it('are voided with a reason, not deleted', async () => {
    const b = await booked();
    const paid = (await b.pay(500)).body.payments[0];
    const void_ = (body: unknown) => b.manager.call('POST', `${b.url}/payments/${paid.id}/void`, body);
    expect((await void_({})).status).toBe(400);
    const { body } = await void_({ reason: 'Cheque bounced' });
    expect(body).toMatchObject({ received: 1_000_000, payments: [{ voidReason: 'Cheque bounced' }] });
  });

  it('refuse future dates and unknown methods', async () => {
    const b = await booked();
    expect((await b.pay(100, { paidOn: day(1) })).status).toBe(400);
    expect((await b.pay(100, { method: 'BARTER' })).status).toBe(400);
  });

  it('are changed only by managers and seen only by the booking agent', async () => {
    const b = await booked();
    const other = await t.signIn('AGENT');
    const body = { id: randomUUID(), amount: 100, paidOn: today(), method: 'CASH' };
    expect((await b.agent.call('POST', `${b.url}/payments`, body)).status).toBe(403);
    expect((await b.agent.call('PUT', `${b.url}/plan`, { installments: PLAN })).status).toBe(403);
    expect((await b.agent.call('GET', `${b.url}/payments`)).status).toBe(200);
    expect((await other.call('GET', `${b.url}/payments`)).status).toBe(404);
  });
});
