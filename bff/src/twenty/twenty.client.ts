import { randomUUID } from 'node:crypto';

import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

import type { Config } from '../config/config.js';
import { errors } from '../errors.js';
import type {
  BookingRecord, Lead, LeadChanges, Member, NewLead, NewVisit, Role, Twenty, TwentyUnit, UnitStatus,
  Visit, VisitChanges,
} from './types.js';

// From twenty-app/src/constants/ids.ts. Labels can be renamed, these cannot.
const SALES_AGENT = '039bb981-1da0-4cdf-a561-cbfe9ce2a610';
const SALES_MANAGER = '0420e2c9-ff2d-4041-971a-78a201bfbae2';

const CURRENCY = 'PKR';
const PAGE = 100;
const MAX_PAGES = 50;

export class TwentyError extends Error {
  // unreachable: no usable answer. refused: Twenty answered with an error.
  constructor(readonly kind: 'unreachable' | 'refused', message: string, readonly codes: string[] = []) {
    super(message);
  }
}

type Json = Record<string, any>;
type Page = { edges: { node: Json }[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };

const fullName = (name: Json | null | undefined) =>
  [name?.firstName, name?.lastName].filter(Boolean).join(' ').trim();

const OPEN_LEAD = { not: { pipelineStage: { in: ['BOOKED', 'LOST'] } } };

const UNIT_FIELDS = `id name status unitType floor bedrooms areaSqft facing
  price { amountMicros currencyCode } project { id name } tower { id name }`;

const PERSON_FIELDS = `id name { firstName lastName } phones { primaryPhoneNumber primaryPhoneCallingCode }`;

const LEAD_FIELDS = `id name pipelineStage temperature nextFollowUpAt lostReason
  owner { id name { firstName lastName } }
  pointOfContact { ${PERSON_FIELDS} }`;

const VISIT_FIELDS = `id scheduledAt status outcome notes { markdown }
  opportunity { id name } person { ${PERSON_FIELDS} } project { id name }
  assignedAgent { id name { firstName lastName } }`;

const toUnit = (n: Json): TwentyUnit => ({
  id: n.id,
  name: n.name ?? '',
  status: n.status,
  unitType: n.unitType ?? null,
  floor: n.floor ?? null,
  bedrooms: n.bedrooms ?? null,
  areaSqft: n.areaSqft ?? null,
  facing: n.facing ?? null,
  priceMicros: n.price?.amountMicros == null ? null : Number(n.price.amountMicros),
  currency: n.price?.currencyCode || CURRENCY,
  project: n.project ?? null,
  tower: n.tower ?? null,
});

const toMember = (n: Json | null) => (n ? { id: n.id as string, name: fullName(n.name) } : null);

const toPerson = (n: Json | null): Lead['person'] =>
  n && {
    id: n.id,
    name: fullName(n.name),
    phone: [n.phones?.primaryPhoneCallingCode, n.phones?.primaryPhoneNumber].filter(Boolean).join('') || null,
  };

const toLead = (n: Json): Lead => ({
  id: n.id,
  name: n.name ?? '',
  stage: n.pipelineStage,
  temperature: n.temperature ?? null,
  nextFollowUpAt: n.nextFollowUpAt ?? null,
  lostReason: n.lostReason ?? null,
  owner: toMember(n.owner),
  person: toPerson(n.pointOfContact),
});

const toVisit = (n: Json): Visit => ({
  id: n.id,
  scheduledAt: n.scheduledAt ?? null,
  status: n.status,
  outcome: n.outcome ?? null,
  notes: n.notes?.markdown ?? '',
  lead: n.opportunity ?? null,
  person: toPerson(n.person),
  project: n.project ?? null,
  agent: toMember(n.assignedAgent),
});

export class TwentyClient implements Twenty {
  private readonly origin: string;

  constructor(
    private readonly config: Pick<Config, 'TWENTY_URL' | 'TWENTY_API_KEY'> & Partial<Pick<Config, 'TWENTY_PUBLIC_URL'>>,
  ) {
    this.origin = (config.TWENTY_PUBLIC_URL ?? config.TWENTY_URL).replace(/\/+$/, '');
  }

  async login(email: string, password: string): Promise<Member> {
    let userToken: string;
    let passwordAccepted = false;
    try {
      const first = await this.call('/metadata', `
        mutation Login($email: String!, $password: String!, $origin: String!) {
          getLoginTokenFromCredentials(email: $email, password: $password, origin: $origin) {
            loginToken { token }
          }
        }`, { email, password, origin: this.origin });
      passwordAccepted = true;
      const second = await this.call('/metadata', `
        mutation Tokens($loginToken: String!, $origin: String!) {
          getAuthTokensFromLoginToken(loginToken: $loginToken, origin: $origin) {
            tokens { accessOrWorkspaceAgnosticToken { token } }
          }
        }`, { loginToken: first.getLoginTokenFromCredentials.loginToken.token, origin: this.origin });
      userToken = second.getAuthTokensFromLoginToken.tokens.accessOrWorkspaceAgnosticToken.token;
    } catch (error) {
      if (!(error instanceof TwentyError)) throw error;
      if (error.codes.some((c) => c.startsWith('TWO_FACTOR'))) throw errors.twoFactor();
      // Only a refusal of the password itself may be blamed on the password.
      if (passwordAccepted || error.kind === 'unreachable' || error.codes.includes('INTERNAL_SERVER_ERROR')) {
        throw error;
      }
      throw errors.wrongLogin();
    }

    const { currentUser } = await this.call('/metadata', `{
      currentUser { workspaceMember {
        id name { firstName lastName }
        roles { universalIdentifier canUpdateAllSettings }
      } }
    }`, {}, userToken);
    const member = currentUser?.workspaceMember;
    const roles: Json[] = member?.roles ?? [];
    const has = (id: string) => roles.some((r) => r.universalIdentifier === id);
    const role: Role | null =
      has(SALES_MANAGER) || roles.some((r) => r.canUpdateAllSettings)
        ? 'MANAGER'
        : has(SALES_AGENT) ? 'AGENT' : null;
    if (!member || !role) throw errors.noAccess();
    return { id: member.id, name: fullName(member.name) || email, role };
  }

  async memberExists(id: string): Promise<boolean> {
    return (await this.byId('workspaceMembers', 'WorkspaceMember', 'id', id)) !== null;
  }

  async listUnits(): Promise<TwentyUnit[]> {
    return (await this.all('units', 'Unit', UNIT_FIELDS, {}, [{ name: 'AscNullsLast' }])).map(toUnit);
  }

  async getUnit(id: string): Promise<TwentyUnit | null> {
    const node = await this.byId('units', 'Unit', UNIT_FIELDS, id);
    return node && toUnit(node);
  }

  async setUnitStatus(id: string, status: UnitStatus, holdExpiresAt: Date | null): Promise<void> {
    await this.update('Unit', id, { status, holdExpiresAt: holdExpiresAt?.toISOString() ?? null });
  }

  async savePerson(p: { id: string; name: string; phone: string }): Promise<void> {
    const [firstName = '', ...rest] = p.name.split(/\s+/);
    await this.upsert('Person', {
      id: p.id,
      name: { firstName, lastName: rest.join(' ') },
      phones: { primaryPhoneNumber: p.phone },
    });
  }

  async saveBooking(b: BookingRecord): Promise<void> {
    await this.upsert('Booking', {
      id: b.id,
      name: b.name,
      bookingDate: b.bookingDate,
      status: b.status,
      tokenAmount: { amountMicros: b.tokenAmountMicros, currencyCode: CURRENCY },
      totalPrice: { amountMicros: b.totalPriceMicros, currencyCode: CURRENCY },
      unitId: b.unitId,
      opportunityId: b.leadId,
      personId: b.personId,
    });
  }

  async listOpenLeads(ownerId: string | null): Promise<Lead[]> {
    const filter = ownerId ? { and: [{ ownerId: { eq: ownerId } }, OPEN_LEAD] } : OPEN_LEAD;
    const nodes = await this.all('opportunities', 'Opportunity', LEAD_FIELDS, filter, [
      { nextFollowUpAt: 'AscNullsLast' },
    ]);
    return nodes.map(toLead);
  }

  async getLead(id: string): Promise<Lead | null> {
    const node = await this.byId('opportunities', 'Opportunity', LEAD_FIELDS, id);
    return node && toLead(node);
  }

  async findBuyer(phone: string) {
    // Twenty stores the number without its country code; imported records may
    // still have the local or the full form.
    const national = parsePhoneNumberFromString(phone)?.nationalNumber ?? phone;
    const people = await this.all('people', 'Person', 'id', {
      phones: { primaryPhoneNumber: { in: [national, `0${national}`, phone] } },
    }, [{ createdAt: 'AscNullsLast' }]);
    if (people.length === 0) return { personId: null, openLead: null };
    const leads = await this.all('opportunities', 'Opportunity', LEAD_FIELDS, {
      and: [{ pointOfContactId: { in: people.map((p) => p.id) } }, OPEN_LEAD],
    }, [{ createdAt: 'AscNullsLast' }]);
    return { personId: people[0]!.id as string, openLead: leads[0] ? toLead(leads[0]) : null };
  }

  async createLead(l: NewLead): Promise<void> {
    await this.upsert('Opportunity', {
      id: l.id,
      name: l.name,
      pipelineStage: 'NEW_LEAD',
      leadSource: l.source,
      temperature: l.temperature,
      interestedProjectId: l.projectId,
      pointOfContactId: l.personId,
      ownerId: l.ownerId,
    });
  }

  async updateLead(id: string, { stage, ...rest }: LeadChanges): Promise<void> {
    await this.update('Opportunity', id, { ...rest, ...(stage ? { pipelineStage: stage } : {}) });
  }

  async listProjects(): Promise<{ id: string; name: string }[]> {
    const nodes = await this.all('projects', 'Project', 'id name', {}, [{ name: 'AscNullsLast' }]);
    return nodes.map((n) => ({ id: n.id, name: n.name ?? '' }));
  }

  async listVisits(agentId: string | null, since: Date): Promise<Visit[]> {
    const current = { or: [{ status: { eq: 'SCHEDULED' } }, { scheduledAt: { gte: since.toISOString() } }] };
    const filter = agentId ? { and: [{ assignedAgentId: { eq: agentId } }, current] } : current;
    const nodes = await this.all('siteVisits', 'SiteVisit', VISIT_FIELDS, filter, [
      { scheduledAt: 'AscNullsLast' },
    ]);
    return nodes.map(toVisit);
  }

  async getVisit(id: string): Promise<Visit | null> {
    const node = await this.byId('siteVisits', 'SiteVisit', VISIT_FIELDS, id);
    return node && toVisit(node);
  }

  async saveVisit({ leadId, agentId, ...visit }: NewVisit): Promise<void> {
    await this.upsert('SiteVisit', {
      ...visit, status: 'SCHEDULED', opportunityId: leadId, assignedAgentId: agentId,
    });
  }

  async updateVisit(id: string, { notes, ...rest }: VisitChanges): Promise<void> {
    await this.update('SiteVisit', id, { ...rest, ...(notes === undefined ? {} : { notes: { markdown: notes } }) });
  }

  // Used by check.ts. Tries to update a record that does not exist.
  async mayUpdate(type: string): Promise<boolean> {
    try {
      await this.update(type, randomUUID(), {});
      return true;
    } catch (error) {
      if (!(error instanceof TwentyError) || error.kind !== 'refused') throw error;
      if (error.codes.includes('NOT_FOUND')) return true;
      if (error.codes.includes('FORBIDDEN')) return false;
      throw error;
    }
  }

  private async all(plural: string, type: string, fields: string, filter: Json, orderBy: Json[]) {
    const nodes: Json[] = [];
    let after: string | null = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const data: Json = await this.call('/graphql', `
        query List($filter: ${type}FilterInput, $orderBy: [${type}OrderByInput], $after: String) {
          ${plural}(filter: $filter, orderBy: $orderBy, first: ${PAGE}, after: $after) {
            edges { node { ${fields} } }
            pageInfo { hasNextPage endCursor }
          }
        }`, { filter, orderBy, after });
      const result: Page = data[plural];
      nodes.push(...result.edges.map((e) => e.node));
      if (!result.pageInfo.hasNextPage) return nodes;
      after = result.pageInfo.endCursor;
    }
    // Better to fail loudly than to silently hide records from agents.
    throw new TwentyError('refused', `More than ${PAGE * MAX_PAGES} ${plural}; raise MAX_PAGES`);
  }

  private async byId(plural: string, type: string, fields: string, id: string): Promise<Json | null> {
    const data = await this.call('/graphql', `
      query ById($filter: ${type}FilterInput) {
        ${plural}(filter: $filter, first: 1) { edges { node { ${fields} } } }
      }`, { filter: { id: { eq: id } } });
    return (data[plural] as Page).edges[0]?.node ?? null;
  }

  private async update(type: string, id: string, data: Json): Promise<void> {
    await this.call('/graphql', `
      mutation Update($id: UUID!, $data: ${type}UpdateInput!) { update${type}(id: $id, data: $data) { id } }`,
      { id, data });
  }

  private async upsert(type: string, data: Json): Promise<void> {
    await this.call('/graphql', `
      mutation Save($data: ${type}CreateInput!) { create${type}(data: $data, upsert: true) { id } }`,
      { data });
  }

  private async call(path: string, query: string, variables: Json, token?: string): Promise<Json> {
    // Signing in is the only thing done without the API key.
    const signingIn = path === '/metadata' && !token;
    let body: { data?: Json; errors?: { message: string; extensions?: Json }[] };
    try {
      const response = await fetch(new URL(path, this.config.TWENTY_URL), {
        method: 'POST',
        headers: {
          // No Origin header: Twenty refuses sign-ins whose Origin differs from
          // the address used, and in Docker that is server:3000.
          'content-type': 'application/json',
          ...(signingIn ? {} : { authorization: `Bearer ${token ?? this.config.TWENTY_API_KEY}` }),
        },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(15_000),
      });
      body = (await response.json()) as typeof body;
    } catch (error) {
      throw new TwentyError('unreachable', `Twenty is unreachable: ${(error as Error).message}`);
    }
    if (body.errors?.length) {
      const codes = body.errors.flatMap((e) => [e.extensions?.code, e.extensions?.subCode]).filter(Boolean);
      throw new TwentyError('refused', body.errors.map((e) => e.message).join('; '), codes);
    }
    if (!body.data) throw new TwentyError('unreachable', 'Twenty sent an unexpected answer');
    return body.data;
  }
}
