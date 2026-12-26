import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { start } from './support.js';

let t: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  t = await start();
});
afterAll(() => t.stop());

const details = { buyerName: 'Test Buyer', buyerPhone: '+92 300 0000000', tokenAmount: 500_000, totalPrice: 20_000_000 };
const expire = (id: string) =>
  t.db.pool.query(`UPDATE reservation SET hold_expires_at = now() - interval '1 minute' WHERE id = $1`, [id]);

describe('holding a unit', () => {
  it('lets exactly one of 25 agents win the same unit', async () => {
    const agents = await Promise.all(Array.from({ length: 25 }, () => t.signIn('AGENT')));
    for (let round = 0; round < 5; round++) {
      const unitId = t.addUnit();
      const results = await Promise.all(agents.map((a) => a.call('POST', '/reservations', { unitId })));
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      const losers = results.filter((r) => r.status !== 200);
      // An agent who won 3 earlier rounds would hit the limit instead.
      for (const r of losers) expect(['UNIT_TAKEN', 'HOLD_LIMIT']).toContain(r.body.code);
      const { rows } = await t.db.pool.query(
        `SELECT count(*)::int AS n FROM reservation WHERE unit_id = $1 AND status = 'HELD'`, [unitId]);
      expect(rows[0].n).toBe(1);
    }
  });

  it('is refused by the database itself, not only by the code', async () => {
    const unitId = t.addUnit();
    const insert = () => t.db.pool.query(
      `INSERT INTO reservation (unit_id, unit_name, status, agent_id, agent_name, hold_expires_at)
       VALUES ($1, 'x', 'HELD', gen_random_uuid(), 'x', now() + interval '1 hour')`, [unitId]);
    await insert();
    await expect(insert()).rejects.toThrow('reservation_one_active_per_unit');
    await t.db.pool.query('DELETE FROM reservation WHERE unit_id = $1', [unitId]);
  });

  it('keeps an agent to 3 holds even with parallel taps', async () => {
    const agent = await t.signIn('AGENT');
    const units = Array.from({ length: 8 }, () => t.addUnit());
    const results = await Promise.all(units.map((unitId) => agent.call('POST', '/reservations', { unitId })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(3);
    expect(results.filter((r) => r.body.code === 'HOLD_LIMIT')).toHaveLength(5);
  });

  it('treats a repeated tap as the same hold', async () => {
    const agent = await t.signIn('AGENT');
    const unitId = t.addUnit();
    const [a, b] = await Promise.all([1, 2].map(() => agent.call('POST', '/reservations', { unitId })));
    expect([a!.status, b!.status]).toEqual([200, 200]);
    expect(a!.body.id).toBe(b!.body.id);
  });

  it.each(['SOLD', 'BLOCKED', 'HELD', 'BOOKED'] as const)('refuses a unit the office marked %s', async (status) => {
    const agent = await t.signIn('AGENT');
    const result = await agent.call('POST', '/reservations', { unitId: t.addUnit(status) });
    expect(result.body.code).toBe('UNIT_UNAVAILABLE');
  });

  it('frees the unit when the hold runs out', async () => {
    const [first, second] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const unitId = t.addUnit();
    const held = await first.call('POST', '/reservations', { unitId });
    await t.sync.runOnce();
    expect(t.twenty.units.get(unitId)!.status).toBe('HELD');
    await expire(held.body.id);

    expect((await first.call('POST', `/reservations/${held.body.id}/book`, details)).body.code).toBe('HOLD_EXPIRED');
    const listed = (await second.call('GET', '/units')).body.find((u: { id: string }) => u.id === unitId);
    expect(listed).toMatchObject({ status: 'AVAILABLE', reservation: null });
    expect((await second.call('POST', '/reservations', { unitId })).status).toBe(200);
  });

  it('releases expired holds in Twenty without anyone asking', async () => {
    const agent = await t.signIn('AGENT');
    const unitId = t.addUnit();
    const held = await agent.call('POST', '/reservations', { unitId });
    await t.sync.runOnce();
    await expire(held.body.id);
    await t.sync.runOnce();
    expect(t.twenty.units.get(unitId)).toMatchObject({ status: 'AVAILABLE', holdExpiresAt: null });
  });
});

describe('booking a held unit', () => {
  it('goes from hold to confirmed, and Twenty follows', async () => {
    const [agent, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
    const unitId = t.addUnit();
    const { body: held } = await agent.call('POST', '/reservations', { unitId });
    const booked = await agent.call('POST', `/reservations/${held.id}/book`, details);
    expect(booked.body).toMatchObject({ status: 'PENDING', tokenAmount: 500_000, totalPrice: 20_000_000, buyerPhone: '+923000000000' });
    await t.sync.runOnce();
    expect(t.twenty.units.get(unitId)!.status).toBe('BOOKED');
    const record = t.twenty.bookings.get(held.id)!;
    expect(record).toMatchObject({ status: 'TOKEN_RECEIVED', tokenAmountMicros: 500_000 * 1e6, unitId });
    expect(t.twenty.people.get(record.personId)).toEqual({ name: 'Test Buyer', phone: '+923000000000' });

    expect((await agent.call('POST', `/reservations/${held.id}/confirm`)).status).toBe(403);
    expect((await manager.call('POST', `/reservations/${held.id}/confirm`)).body.status).toBe('CONFIRMED');
    await t.sync.runOnce();
    expect(t.twenty.bookings.get(held.id)!.status).toBe('CONFIRMED');
  });

  it('only managers cancel, with a reason, and the unit is free again', async () => {
    const [agent, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
    const unitId = t.addUnit();
    const { body: held } = await agent.call('POST', '/reservations', { unitId });
    await agent.call('POST', `/reservations/${held.id}/book`, details);
    expect((await agent.call('POST', `/reservations/${held.id}/release`)).body.code).toBe('WRONG_STATE');
    expect((await agent.call('POST', `/reservations/${held.id}/cancel`, { reason: 'changed mind' })).status).toBe(403);
    expect((await manager.call('POST', `/reservations/${held.id}/cancel`, {})).status).toBe(400);
    expect((await manager.call('POST', `/reservations/${held.id}/cancel`, { reason: 'changed mind' })).status).toBe(200);
    await t.sync.runOnce();
    expect(t.twenty.bookings.get(held.id)!.status).toBe('CANCELLED');
    expect(t.twenty.units.get(unitId)!.status).toBe('AVAILABLE');
  });

  it("uses the lead's own contact, and only for the agent's own leads", async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const { body: held } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    const personId = '3f0e2b52-6f0a-4f43-9d0e-0a4b8b1f7c11';
    const foreign = t.addLead(other.member);
    const own = t.addLead(agent.member, { id: personId, name: 'P', phone: null });
    expect((await agent.call('POST', `/reservations/${held.id}/book`, { ...details, leadId: foreign })).status).toBe(404);
    expect((await agent.call('POST', `/reservations/${held.id}/book`, { ...details, leadId: own })).status).toBe(200);
    await t.sync.runOnce();
    expect(t.twenty.bookings.get(held.id)).toMatchObject({ leadId: own, personId });
    expect(t.twenty.people.has(personId)).toBe(false);
  });

  it.each([
    [{ tokenAmount: 0 }], [{ tokenAmount: 1.5 }], [{ tokenAmount: 30_000_000 }], [{ buyerPhone: 'abc' }], [{ buyerPhone: '0300 123' }], [{ buyerName: '' }],
  ])('rejects bad details %j', async (bad) => {
    const agent = await t.signIn('AGENT');
    const { body: held } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    expect((await agent.call('POST', `/reservations/${held.id}/book`, { ...details, ...bad })).status).toBe(400);
  });

  it('stores local phone numbers in the form Twenty accepts', async () => {
    const agent = await t.signIn('AGENT');
    const { body: held } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    const booked = await agent.call('POST', `/reservations/${held.id}/book`, { ...details, buyerPhone: '0300 7654321' });
    expect(booked.body.buyerPhone).toBe('+923007654321');
  });

  it("hides and protects other agents' reservations", async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const unitId = t.addUnit();
    const { body: held } = await agent.call('POST', '/reservations', { unitId });
    expect((await other.call('POST', `/reservations/${held.id}/release`)).status).toBe(404);
    expect((await other.call('POST', `/reservations/${held.id}/book`, details)).status).toBe(404);
    await agent.call('POST', `/reservations/${held.id}/book`, details);
    expect((await other.call('GET', '/reservations')).body).toEqual([]);
    const unit = (await other.call('GET', '/units')).body.find((u: { id: string }) => u.id === unitId);
    expect(unit.reservation).toMatchObject({ agentName: agent.member.name, mine: false });
    expect(JSON.stringify(unit)).not.toContain('Buyer');
  });
});

describe('copying to Twenty', () => {
  it('keeps the booking while Twenty is down and catches up later', async () => {
    const agent = await t.signIn('AGENT');
    const unitId = t.addUnit();
    const { body: held } = await agent.call('POST', '/reservations', { unitId });
    t.twenty.down = true;
    try {
      expect((await agent.call('POST', `/reservations/${held.id}/book`, details)).status).toBe(200);
      await t.sync.runOnce();
    } finally {
      t.twenty.down = false;
    }
    expect((await agent.call('GET', '/reservations')).body[0]).toMatchObject({ status: 'PENDING', syncing: true });
    await t.db.pool.query('UPDATE reservation SET next_sync_at = now() WHERE id = $1', [held.id]);
    await t.sync.runOnce();
    expect(t.twenty.bookings.get(held.id)!.status).toBe('TOKEN_RECEIVED');
    expect((await agent.call('GET', '/reservations')).body[0].syncing).toBe(false);
  });

  it('never frees a unit that someone else has taken since', async () => {
    const [first, second] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const unitId = t.addUnit();
    const { body: held } = await first.call('POST', '/reservations', { unitId });
    await first.call('POST', `/reservations/${held.id}/release`);
    await second.call('POST', '/reservations', { unitId });
    await t.sync.runOnce();
    expect(t.twenty.units.get(unitId)!.status).toBe('HELD');
  });

  it('leaves units alone once the office marks them sold', async () => {
    const agent = await t.signIn('AGENT');
    const unitId = t.addUnit();
    const { body: held } = await agent.call('POST', '/reservations', { unitId });
    t.twenty.units.get(unitId)!.status = 'SOLD';
    await agent.call('POST', `/reservations/${held.id}/release`);
    await t.sync.runOnce();
    expect(t.twenty.units.get(unitId)!.status).toBe('SOLD');
  });

  it('stops once everything is copied', async () => {
    for (let i = 0; i < 20; i++) await t.sync.runOnce();
    const before = t.twenty.writes;
    await t.sync.runOnce();
    expect(t.twenty.writes).toBe(before);
  });
});
