import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { NotifyService } from '../src/notify/notify.service.js';
import { start } from './support.js';

let t: Awaited<ReturnType<typeof start>>;
let sent: { endpoint: string; title: string }[] = [];
beforeAll(async () => {
  t = await start({ VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'x', VAPID_SUBJECT: 'mailto:a@example.com' });
  t.app.get(NotifyService).deliver = async (to, text) => {
    if (to.endpoint.endsWith('gone')) throw Object.assign(new Error('gone'), { statusCode: 410 });
    sent.push({ endpoint: to.endpoint, title: JSON.parse(text).title });
  };
});
afterAll(() => t.stop());
beforeEach(async () => {
  sent = [];
  await t.db.pool.query('DELETE FROM push_subscription');
  for (const all of [t.twenty.leads, t.twenty.visits]) all.clear();
});

const HOUR = 3_600_000;
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const device = (name: string = randomUUID()) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: { p256dh: 'a'.repeat(20), auth: 'b'.repeat(20) },
});
const withPhone = async (role: 'AGENT' | 'MANAGER') => {
  const person = await t.signIn(role);
  const phone = device();
  expect((await person.call('POST', '/notifications', phone)).status).toBe(204);
  return { ...person, phone, titles: () => sent.filter((s) => s.endpoint === phone.endpoint).map((s) => s.title) };
};
const settled = () => new Promise((done) => setTimeout(done, 150));

describe('lead details', () => {
  it('can be edited by the owner', async () => {
    const agent = await t.signIn('AGENT');
    const id = t.addLead(agent.member);
    const { body } = await agent.call('PATCH', `/leads/${id}`, { budget: 15_000_000, unitTypes: ['SHOP'], temperature: 'HOT' });
    expect(body).toMatchObject({ budget: 15_000_000, unitTypes: ['SHOP'], temperature: 'HOT' });
    expect((await agent.call('PATCH', `/leads/${id}`, { projectId: randomUUID() })).status).toBe(404);
    expect((await agent.call('PATCH', `/leads/${id}`, { unitTypes: ['CASTLE'] })).status).toBe(400);
  });
});

describe('assigning a lead', () => {
  it('is for managers, moves coming visits and tells the new agent', async () => {
    const [from, to, manager] = [await t.signIn('AGENT'), await withPhone('AGENT'), await t.signIn('MANAGER')];
    const id = t.addLead(from.member);
    const visit = { id: randomUUID(), leadId: id, scheduledAt: at(24) };
    await from.call('POST', '/visits', visit);
    const give = (who: typeof from) => who.call('PATCH', `/leads/${id}`, { ownerId: to.member.id });
    expect((await give(from)).status).toBe(403);
    expect((await give(manager)).body.owner.id).toBe(to.member.id);
    expect((await from.call('GET', '/leads')).body).toEqual([]);
    expect((await to.call('GET', '/visits')).body.map((v: any) => v.id)).toEqual([visit.id]);
    await settled();
    expect(to.titles()).toEqual(['New lead for you']);
    expect((await manager.call('PATCH', `/leads/${id}`, { ownerId: randomUUID() })).status).toBe(404);
  });

  it('shows the team only to managers', async () => {
    expect((await (await t.signIn('AGENT')).call('GET', '/members')).status).toBe(403);
    expect((await (await t.signIn('MANAGER')).call('GET', '/members')).body.length).toBeGreaterThan(1);
  });
});

describe('the contact log', () => {
  it('marks a new lead as contacted and saves a retried call once', async () => {
    const agent = await t.signIn('AGENT');
    const id = t.addLead(agent.member);
    const call = { id: randomUUID(), kind: 'CALL', text: 'Wants 2 bed', nextFollowUpAt: at(24) };
    await agent.call('POST', `/leads/${id}/notes`, call);
    const { body } = await agent.call('POST', `/leads/${id}/notes`, call);
    expect(body).toMatchObject([{ title: `Call – ${agent.member.name}`, text: 'Wants 2 bed' }]);
    const lead = (await agent.call('GET', '/leads')).body[0];
    expect(lead).toMatchObject({ stage: 'CONTACTED', nextFollowUpAt: call.nextFollowUpAt });
    expect(lead.lastContactedAt).toBeTruthy();
  });

  it('is closed to other agents, and ids cannot be reused to change their notes', async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const [mine, theirs] = [t.addLead(agent.member), t.addLead(other.member)];
    const note = { id: randomUUID(), kind: 'NOTE', text: 'Private' };
    await other.call('POST', `/leads/${theirs}/notes`, note);
    expect((await agent.call('GET', `/leads/${theirs}/notes`)).status).toBe(404);
    await agent.call('POST', `/leads/${mine}/notes`, { ...note, text: 'Changed' });
    expect((await other.call('GET', `/leads/${theirs}/notes`)).body[0].text).toBe('Private');
  });
});

describe('home', () => {
  it('shows what needs attention, and team numbers only to managers', async () => {
    const [agent, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
    const late = t.addLead(agent.member);
    t.twenty.leads.get(late)!.nextFollowUpAt = at(-1);
    t.twenty.leads.get(t.addLead(agent.member))!.nextFollowUpAt = at(72);
    const { body: held } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    const mine = (await agent.call('GET', '/home')).body;
    expect(mine.followUps.map((l: any) => l.id)).toEqual([late]);
    expect(mine.holds.map((r: any) => r.id)).toEqual([held.id]);
    expect(mine).toMatchObject({ openLeads: 2, team: null, units: null });

    await agent.call('POST', `/reservations/${held.id}/book`, {
      buyerName: 'Test Buyer', buyerPhone: '03000000000', tokenAmount: 1, totalPrice: 5_000_000,
    });
    expect((await manager.call('GET', '/home')).body.approvals.map((r: any) => r.id)).toEqual([held.id]);
    await manager.call('POST', `/reservations/${held.id}/confirm`);
    const { body } = await manager.call('GET', '/home');
    expect(body).toMatchObject({ approvals: [], month: { bookings: 1, value: 5_000_000 } });
    expect(body.team.find((r: any) => r.agentId === agent.member.id)).toMatchObject({ leads: 2, late: 1, bookings: 1 });
  });
});

describe('notifications', () => {
  it('follow a booking to the managers and back to the agent', async () => {
    const [agent, manager] = [await withPhone('AGENT'), await withPhone('MANAGER')];
    const { body: { id } } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    await agent.call('POST', `/reservations/${id}/book`, {
      buyerName: 'Test Buyer', buyerPhone: '03000000000', tokenAmount: 1, totalPrice: 5,
    });
    await manager.call('POST', `/reservations/${id}/confirm`);
    await manager.call('POST', `/reservations/${id}/confirm`); // a repeat is no news
    await settled();
    expect(manager.titles()).toEqual([expect.stringContaining('to approve')]);
    expect(agent.titles()).toEqual([expect.stringContaining('confirmed')]);
  });

  it('remind once about follow-ups, visits and holds', async () => {
    const agent = await withPhone('AGENT');
    const due = t.addLead(agent.member);
    t.twenty.leads.get(due)!.nextFollowUpAt = at(-0.1);
    t.twenty.leads.get(t.addLead(agent.member))!.nextFollowUpAt = at(-30); // too old
    await agent.call('POST', '/visits', { id: randomUUID(), leadId: due, scheduledAt: at(0.5) });
    const { body } = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
    await t.db.pool.query(`UPDATE reservation SET hold_expires_at = now() + interval '1 hour' WHERE id = $1`, [body.id]);
    await Promise.all([t.reminders.runOnce(), t.reminders.runOnce()]);
    await t.reminders.runOnce();
    expect(agent.titles().sort()).toEqual([
      expect.stringContaining('hold ends'), expect.stringContaining('Follow up'), expect.stringContaining('Site visit at'),
    ]);
  });

  it('accept only real push services, and forget phones that are gone', async () => {
    const agent = await t.signIn('AGENT');
    for (const endpoint of ['https://10.0.0.1/x', 'http://fcm.googleapis.com/x', 'https://evilfcm.googleapis.com.example.com/x', 'https://notfcm.googleapis.com.evil.test/']) {
      expect((await agent.call('POST', '/notifications', { ...device(), endpoint })).status).toBe(400);
    }
    await agent.call('POST', '/notifications', device('gone'));
    await t.app.get(NotifyService).toMember(agent.member.id, { title: 'x', body: 'x', tab: 'home' });
    expect((await t.db.pool.query('SELECT 1 FROM push_subscription')).rows).toHaveLength(0);
  });

  it('stop when the person turns them off', async () => {
    const agent = await withPhone('AGENT');
    await agent.call('DELETE', '/notifications', { endpoint: agent.phone.endpoint });
    await t.app.get(NotifyService).toMember(agent.member.id, { title: 'x', body: 'x', tab: 'home' });
    expect(agent.titles()).toEqual([]);
  });
});
