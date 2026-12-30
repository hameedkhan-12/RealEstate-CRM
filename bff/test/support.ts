import 'reflect-metadata';

import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';

import pg from 'pg';

import { createApp } from '../src/app.js';
import type { Config } from '../src/config/config.js';
import { errors } from '../src/errors.js';
import { TwentyError } from '../src/twenty/twenty.client.js';
import type {
  BookingRecord, Lead, LeadChanges, LeadNote, Member, NewLead, NewVisit, Role, Twenty, TwentyUnit, UnitStatus, Visit,
  VisitChanges,
} from '../src/twenty/types.js';

const SERVER = process.env.TEST_DATABASE_URL ?? 'postgres://bff:bff_local_dev@localhost:5433/bff';

export class FakeTwenty implements Twenty {
  members = new Map<string, Member>(); // by email
  units = new Map<string, TwentyUnit & { holdExpiresAt?: Date | null }>();
  leads = new Map<string, Lead>();
  people = new Map<string, { name: string; phone: string }>();
  bookings = new Map<string, BookingRecord>();
  projects = new Map<string, { id: string; name: string }>();
  visits = new Map<string, Visit>();
  notes = new Map<string, LeadNote & { leadId: string }>();
  down = false;
  leadWritesFail = false;
  writes = 0;

  private up() {
    if (this.down) throw new TwentyError('unreachable', 'down');
  }
  async login(email: string, password: string, _code?: string) {
    this.up();
    const member = this.members.get(email);
    if (!member || password !== 'right') throw errors.wrongLogin();
    return member;
  }
  async memberExists(id: string) {
    this.up();
    return [...this.members.values()].some((m) => m.id === id);
  }
  async listMembers() {
    return [...this.members.values()].map(({ id, name }) => ({ id, name }));
  }
  async listUnits() {
    this.up();
    return [...this.units.values()].map((u) => ({ ...u }));
  }
  async getUnit(id: string) {
    this.up();
    const unit = this.units.get(id);
    return unit ? { ...unit } : null;
  }
  async setUnitStatus(id: string, status: UnitStatus, holdExpiresAt: Date | null) {
    this.up();
    this.writes++;
    Object.assign(this.units.get(id)!, { status, holdExpiresAt });
  }
  async savePerson({ id, ...person }: { id: string; name: string; phone: string }) {
    this.up();
    this.people.set(id, person);
  }
  async saveBooking(booking: BookingRecord) {
    this.up();
    this.bookings.set(booking.id, booking);
  }
  async listOpenLeads(ownerId: string | null) {
    return [...this.leads.values()].filter((l) => !ownerId || l.owner?.id === ownerId);
  }
  async getLead(id: string) {
    return this.leads.get(id) ?? null;
  }
  async findBuyer(phone: string) {
    const personId = [...this.people].find(([, p]) => p.phone === phone)?.[0] ?? null;
    const openLead = [...this.leads.values()].find(
      (l) => personId && l.person?.id === personId && l.stage !== 'BOOKED' && l.stage !== 'LOST');
    return { personId, openLead: openLead ?? null };
  }
  async createLead(l: NewLead) {
    const owner = [...this.members.values()].find((m) => m.id === l.ownerId)!;
    this.leads.set(l.id, {
      id: l.id, name: l.name, stage: 'NEW_LEAD', temperature: l.temperature, nextFollowUpAt: null, lostReason: null,
      source: l.source, budgetMicros: null, unitTypes: [], lastContactedAt: null,
      project: this.projects.get(l.projectId ?? '') ?? null,
      owner: { id: owner.id, name: owner.name }, person: { id: l.personId, ...this.people.get(l.personId)! },
    });
  }
  async updateLead(id: string, { ownerId, projectId, ...changes }: LeadChanges) {
    if (this.leadWritesFail) throw new TwentyError('unreachable', 'down');
    const lead = this.leads.get(id)!;
    Object.assign(lead, changes);
    if (ownerId) lead.owner = this.member(ownerId);
    if (projectId !== undefined) lead.project = this.projects.get(projectId ?? '') ?? null;
  }
  private member(id: string) {
    return [...this.members.values()].map((m) => ({ id: m.id, name: m.name })).find((m) => m.id === id) ?? null;
  }
  async listNotes(leadId: string) {
    return [...this.notes.values()].filter((n) => n.leadId === leadId).reverse()
      .map(({ leadId: _, ...note }) => note);
  }
  async saveNote(leadId: string, note: Omit<LeadNote, 'createdAt'>) {
    this.up();
    this.notes.set(note.id, { createdAt: new Date().toISOString(), ...this.notes.get(note.id), ...note, leadId });
  }
  async listProjects() {
    return [...this.projects.values()];
  }
  async listVisits(agentId: string | null, since: Date) {
    return [...this.visits.values()].filter((v) =>
      (!agentId || v.agent?.id === agentId)
      && (v.status === 'SCHEDULED' || new Date(v.scheduledAt ?? 0) >= since));
  }
  async getVisit(id: string) {
    const visit = this.visits.get(id);
    return visit ? { ...visit } : null;
  }
  async saveVisit(v: NewVisit) {
    const lead = this.leads.get(v.leadId)!;
    this.visits.set(v.id, {
      id: v.id, scheduledAt: v.scheduledAt, status: 'SCHEDULED', outcome: null, notes: '',
      lead: { id: lead.id, name: lead.name }, person: lead.person,
      project: this.projects.get(v.projectId ?? '') ?? null,
      agent: [...this.members.values()].find((m) => m.id === v.agentId) ?? null,
    });
  }
  async updateVisit(id: string, { agentId, ...changes }: VisitChanges) {
    Object.assign(this.visits.get(id)!, changes, agentId ? { agent: this.member(agentId) } : {});
  }
}

export const start = async (overrides: Partial<Config> = {}) => {
  const name = `bff_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Client(SERVER);
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(SERVER);
  url.pathname = `/${name}`;

  const twenty = new FakeTwenty();
  const { app, db, sync, reminders } = await createApp(
    {
      PORT: 0, DATABASE_URL: url.href, TWENTY_URL: 'http://twenty.invalid', TWENTY_API_KEY: 'x',
      SESSION_HOURS: 12, COOKIE_SECURE: false, TRUST_PROXY_HOPS: 0, HOLD_HOURS: 24,
      MAX_HOLDS_PER_AGENT: 3, STATIC_DIR: '',
      VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: '', ...overrides,
    },
    twenty,
  );
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;

  const client = (cookie = '') => async (method: string, path: string, body?: unknown) => {
    const response = await fetch(base + path, {
      method,
      headers: { cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
  };

  return {
    app, db, sync, reminders, twenty,
    anonymous: client(),
    addUnit(status: UnitStatus = 'AVAILABLE') {
      const id = randomUUID();
      twenty.units.set(id, {
        id, name: `A-${twenty.units.size + 1}`, status, unitType: 'APARTMENT', floor: 1, bedrooms: 2,
        areaSqft: 900, facing: null, priceMicros: 20_000_000 * 1e6, currency: 'PKR', project: null, tower: null,
      });
      return id;
    },
    addLead(owner: Member, person: Lead['person'] = null) {
      const id = randomUUID();
      twenty.leads.set(id, {
        id, name: 'Lead', stage: 'NEW_LEAD', temperature: null, nextFollowUpAt: null, lostReason: null,
        source: null, budgetMicros: null, unitTypes: [], lastContactedAt: null, project: null,
        owner: { id: owner.id, name: owner.name }, person,
      });
      return id;
    },
    async signIn(role: Role) {
      const member = { id: randomUUID(), name: `${role} ${twenty.members.size + 1}`, role };
      const email = `${member.id}@example.com`;
      twenty.members.set(email, member);
      const response = await client()('POST', '/login', { email, password: 'right' });
      const cookie = response.headers.get('set-cookie')!.split(';')[0]!;
      return { member, email, call: client(cookie) };
    },
    async stop() {
      await app.close();
      await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
};
