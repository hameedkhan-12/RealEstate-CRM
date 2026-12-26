import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { start } from './support.js';

let t: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  t = await start();
});
afterAll(() => t.stop());

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const form = (leadId: string, extra = {}) => ({ id: randomUUID(), leadId, scheduledAt: inHours(24), ...extra });
const stage = (leadId: string) => t.twenty.leads.get(leadId)!.stage;

describe('scheduling a visit', () => {
  it('saves it for the agent and moves the lead forward', async () => {
    const agent = await t.signIn('AGENT');
    const project = { id: randomUUID(), name: 'Sample Heights' };
    t.twenty.projects.set(project.id, project);
    const leadId = t.addLead(agent.member);
    const { status, body } = await agent.call('POST', '/visits', form(leadId, { projectId: project.id }));
    expect(status).toBe(201);
    expect(body).toMatchObject({ status: 'SCHEDULED', project, agent: { id: agent.member.id }, lead: { id: leadId } });
    expect(stage(leadId)).toBe('SITE_VISIT_SCHEDULED');
  });

  it('makes one visit when the same form is sent twice', async () => {
    const agent = await t.signIn('AGENT');
    const same = form(t.addLead(agent.member));
    await agent.call('POST', '/visits', same);
    expect((await agent.call('POST', '/visits', same)).status).toBe(201);
    expect((await agent.call('GET', '/visits')).body).toHaveLength(1);
  });

  it('refuses past times, unknown projects and leads of other agents', async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const mine = t.addLead(agent.member);
    const post = async (body: unknown) => (await agent.call('POST', '/visits', body)).status;
    expect(await post(form(mine, { scheduledAt: inHours(-1) }))).toBe(400);
    expect(await post(form(mine, { projectId: randomUUID() }))).toBe(404);
    expect(await post(form(t.addLead(other.member)))).toBe(404);
    expect(stage(mine)).toBe('NEW_LEAD');
  });

  it("cannot overwrite another agent's visit by reusing its id", async () => {
    const [agent, other] = [await t.signIn('AGENT'), await t.signIn('AGENT')];
    const theirs = form(t.addLead(other.member));
    await other.call('POST', '/visits', theirs);
    const attack = form(t.addLead(agent.member), { id: theirs.id });
    expect((await agent.call('POST', '/visits', attack)).status).toBe(404);
    expect(t.twenty.visits.get(theirs.id)!.agent!.id).toBe(other.member.id);
  });

  it("by a manager goes to the lead's owner", async () => {
    const [agent, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
    const { body } = await manager.call('POST', '/visits', form(t.addLead(agent.member)));
    expect(body.agent.id).toBe(agent.member.id);
    expect((await agent.call('GET', '/visits')).body).toHaveLength(1);
  });

  it('never moves a lead backwards', async () => {
    const agent = await t.signIn('AGENT');
    const leadId = t.addLead(agent.member);
    t.twenty.leads.get(leadId)!.stage = 'NEGOTIATION';
    await agent.call('POST', '/visits', form(leadId));
    expect(stage(leadId)).toBe('NEGOTIATION');
  });
});

describe('a scheduled visit', () => {
  const scheduled = async () => {
    const agent = await t.signIn('AGENT');
    const visit = form(t.addLead(agent.member));
    await agent.call('POST', '/visits', visit);
    return { agent, visit, patch: (body: unknown) => agent.call('PATCH', `/visits/${visit.id}`, body) };
  };

  it('can move to a new time', async () => {
    const { visit, patch } = await scheduled();
    const scheduledAt = inHours(48);
    expect((await patch({ scheduledAt })).status).toBe(200);
    expect(t.twenty.visits.get(visit.id)).toMatchObject({ scheduledAt, status: 'SCHEDULED' });
  });

  it('needs an outcome when done, then moves the lead and closes', async () => {
    const { visit, patch } = await scheduled();
    expect((await patch({ status: 'COMPLETED' })).status).toBe(400);
    const done = await patch({ status: 'COMPLETED', outcome: 'INTERESTED', notes: 'Liked A-101' });
    expect(done.body).toMatchObject({ status: 'COMPLETED', outcome: 'INTERESTED', notes: 'Liked A-101' });
    expect(stage(visit.leadId)).toBe('SITE_VISIT_DONE');
    expect((await patch({ status: 'CANCELLED' })).body.code).toBe('WRONG_STATE');
    expect((await patch({ scheduledAt: inHours(5) })).body.code).toBe('WRONG_STATE');
  });

  it('leaves the lead alone on a no-show', async () => {
    const { visit, patch } = await scheduled();
    expect((await patch({ status: 'NO_SHOW' })).status).toBe(200);
    expect(stage(visit.leadId)).toBe('SITE_VISIT_SCHEDULED');
  });

  it('says so when only the lead failed to save, and a retry finishes the job', async () => {
    const { visit, patch } = await scheduled();
    const result = { status: 'COMPLETED', outcome: 'READY_TO_BOOK' };
    t.twenty.leadWritesFail = true;
    try {
      expect((await patch(result)).body.code).toBe('LEAD_NOT_MOVED');
    } finally {
      t.twenty.leadWritesFail = false;
    }
    expect((await patch(result)).status).toBe(200);
    expect(stage(visit.leadId)).toBe('SITE_VISIT_DONE');
  });

  it('is hidden from other agents and visible to managers', async () => {
    const { visit } = await scheduled();
    const [other, manager] = [await t.signIn('AGENT'), await t.signIn('MANAGER')];
    expect((await other.call('GET', '/visits')).body).toEqual([]);
    expect((await other.call('PATCH', `/visits/${visit.id}`, { status: 'CANCELLED' })).status).toBe(404);
    expect((await manager.call('GET', '/visits')).body.map((v: { id: string }) => v.id)).toContain(visit.id);
  });
});
