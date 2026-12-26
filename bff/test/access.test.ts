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
      ['GET', '/me'], ['GET', '/units'], ['GET', '/leads'], ['GET', '/reservations'], ['POST', '/reservations'],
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
