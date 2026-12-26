import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config/config.js';
import { start } from './support.js';

let t: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  t = await start();
});
afterAll(() => t.stop());

describe('signing in', () => {
  it('is required everywhere', async () => {
    for (const [method, path] of [
      ['GET', '/me'], ['GET', '/units'], ['GET', '/leads'], ['POST', '/leads'], ['GET', '/reservations'], ['POST', '/reservations'],
      ['GET', '/visits'], ['POST', '/visits'], ['GET', '/projects'],
    ] as const) expect((await t.anonymous(method, path)).body.code).toBe('SIGNED_OUT');
  });

  it('uses a cookie scripts and other sites cannot use, stored only as a hash', async () => {
    const { email } = await t.signIn('AGENT');
    const response = await t.anonymous('POST', '/login', { email, password: 'right' });
    const cookie = response.headers.get('set-cookie')!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const token = cookie.split(';')[0]!.split('=')[1]!;
    const { rows } = await t.db.pool.query('SELECT token_hash FROM session');
    expect(rows.some((r) => r.token_hash.toString().includes(token))).toBe(false);
  });

  it('ends on logout', async () => {
    const agent = await t.signIn('AGENT');
    expect((await agent.call('GET', '/me')).body).toEqual(agent.member);
    expect((await agent.call('POST', '/logout')).status).toBe(204);
    expect((await agent.call('GET', '/me')).status).toBe(401);
  });

  it('slows down password guessing', async () => {
    const { email } = await t.signIn('AGENT');
    const attempt = (password: string) => t.anonymous('POST', '/login', { email, password });
    for (let i = 0; i < 5; i++) expect((await attempt('wrong')).body.code).toBe('WRONG_LOGIN');
    expect((await attempt('right')).body.code).toBe('TOO_MANY_LOGINS');
  });
});

describe('leads', () => {
  it('show agents only their own and managers all', async () => {
    const [agent, other, manager] = [await t.signIn('AGENT'), await t.signIn('AGENT'), await t.signIn('MANAGER')];
    const mine = t.addLead(agent.member);
    const theirs = t.addLead(other.member);
    expect((await agent.call('GET', '/leads')).body.map((l: { id: string }) => l.id)).toEqual([mine]);
    expect((await manager.call('GET', '/leads')).body).toHaveLength(2);
    expect((await agent.call('PATCH', `/leads/${theirs}`, { stage: 'CONTACTED' })).status).toBe(404);
    expect((await agent.call('PATCH', `/leads/${mine}`, { stage: 'CONTACTED' })).body.stage).toBe('CONTACTED');
  });

  it('need a reason when lost, and accept only known fields', async () => {
    const agent = await t.signIn('AGENT');
    const id = t.addLead(agent.member);
    expect((await agent.call('PATCH', `/leads/${id}`, { stage: 'LOST' })).status).toBe(400);
    expect((await agent.call('PATCH', `/leads/${id}`, { stage: 'LOST', lostReason: 'BUDGET' })).status).toBe(200);
    expect((await agent.call('PATCH', `/leads/${id}`, { owner: { id: 'x' } })).status).toBe(400);
  });
});

describe('adding a lead', () => {
  const buyer = (phone: string, extra = {}) => ({ name: 'Walk In', phone, source: 'WALK_IN', ...extra });

  it('saves the buyer and gives the lead to the agent', async () => {
    const agent = await t.signIn('AGENT');
    const { status, body } = await agent.call('POST', '/leads', buyer('0300 1111111', { temperature: 'HOT' }));
    expect(status).toBe(201);
    expect(body).toMatchObject({
      name: 'Walk In', stage: 'NEW_LEAD', temperature: 'HOT',
      owner: { id: agent.member.id }, person: { phone: '+923001111111' },
    });
    expect((await agent.call('GET', '/leads')).body).toHaveLength(1);
  });

  it('refuses a buyer who already has an open lead, however the number is written', async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    await agent.call('POST', '/leads', buyer('0300 2222222'));
    const theirs = await other.call('POST', '/leads', buyer('+92 300 2222222'));
    expect(theirs).toMatchObject({ status: 409, body: { code: 'LEAD_EXISTS' } });
    expect(theirs.body.message).toContain(agent.member.name);
    expect((await agent.call('POST', '/leads', buyer('03002222222'))).body.message).toMatch(/already in your leads/);
  });

  it('lets only one of many agents add the same buyer at once', async () => {
    const agents = await Promise.all(Array.from({ length: 15 }, () => t.signIn('AGENT')));
    const results = await Promise.all(agents.map((a) => a.call('POST', '/leads', buyer('0300 3333333'))));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.body.code === 'LEAD_EXISTS')).toHaveLength(14);
  });

  it('reuses the person when an earlier lead was lost', async () => {
    const agent = await t.signIn('AGENT');
    const first = (await agent.call('POST', '/leads', buyer('0300 4444444'))).body;
    await agent.call('PATCH', `/leads/${first.id}`, { stage: 'LOST', lostReason: 'BUDGET' });
    const again = await agent.call('POST', '/leads', buyer('0300 4444444'));
    expect(again.status).toBe(201);
    expect(again.body.person.id).toBe(first.person.id);
  });

  it('checks the phone number, source and project', async () => {
    const agent = await t.signIn('AGENT');
    const post = async (body: unknown) => (await agent.call('POST', '/leads', body)).status;
    expect(await post(buyer('12345'))).toBe(400);
    expect(await post(buyer('0300 5555555', { source: 'TV' }))).toBe(400);
    expect(await post(buyer('0300 5555555', { projectId: '11111111-1111-4111-8111-111111111111' }))).toBe(404);
  });
});

describe('errors', () => {
  it('stay readable when Twenty is down', async () => {
    const agent = await t.signIn('AGENT');
    t.twenty.down = true;
    try {
      const response = await agent.call('POST', '/reservations', { unitId: t.addUnit() });
      expect(response).toMatchObject({ status: 502, body: { code: 'TWENTY_DOWN' } });
    } finally {
      t.twenty.down = false;
    }
  });

  it('name bad settings without printing their values', () => {
    expect(() => loadConfig({ TWENTY_API_KEY: 'secret-key', TWENTY_URL: 'nope' })).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ TWENTY_API_KEY: 'secret-key', TWENTY_URL: 'nope' })).not.toThrow(/secret-key/);
  });
});
