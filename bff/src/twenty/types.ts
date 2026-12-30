export type Role = 'AGENT' | 'MANAGER';
export type Member = { id: string; name: string; role: Role };

export type UnitStatus = 'AVAILABLE' | 'HELD' | 'BOOKED' | 'SOLD' | 'BLOCKED';

export type TwentyUnit = {
  id: string;
  name: string;
  status: UnitStatus;
  unitType: string | null;
  floor: number | null;
  bedrooms: number | null;
  areaSqft: number | null;
  facing: string | null;
  priceMicros: number | null;
  currency: string;
  project: { id: string; name: string } | null;
  tower: { id: string; name: string } | null;
};

export const LEAD_STAGES = [
  'NEW_LEAD', 'CONTACTED', 'QUALIFIED', 'SITE_VISIT_SCHEDULED',
  'SITE_VISIT_DONE', 'NEGOTIATION', 'BOOKED', 'LOST',
] as const;
export const LOST_REASONS = [
  'BUDGET', 'LOCATION', 'BOUGHT_ELSEWHERE', 'NOT_RESPONDING',
  'NOT_INTERESTED', 'INVALID_NUMBER', 'OTHER',
] as const;

export const LEAD_SOURCES = [
  'META_ADS', 'INSTAGRAM', 'WEBSITE', 'PORTAL', 'WHATSAPP', 'WALK_IN', 'REFERRAL', 'DEALER', 'OTHER',
] as const;
export const UNIT_TYPES = ['APARTMENT', 'SHOP', 'OFFICE', 'VILLA', 'PLOT'] as const;
export const TEMPERATURES = ['HOT', 'WARM', 'COLD'] as const;

export type Lead = {
  id: string;
  name: string;
  stage: (typeof LEAD_STAGES)[number];
  temperature: string | null;
  nextFollowUpAt: string | null;
  lostReason: string | null;
  source: string | null;
  budgetMicros: number | null;
  unitTypes: string[];
  lastContactedAt: string | null;
  project: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
  person: { id: string; name: string; phone: string | null } | null;
};
export type NewLead = {
  id: string;
  name: string;
  source: (typeof LEAD_SOURCES)[number];
  temperature: (typeof TEMPERATURES)[number] | null;
  projectId: string | null;
  personId: string;
  ownerId: string;
};
export type LeadChanges = Partial<Pick<Lead,
  'name' | 'stage' | 'nextFollowUpAt' | 'lostReason' | 'temperature' | 'budgetMicros' | 'unitTypes' | 'lastContactedAt'
> & { projectId: string | null; ownerId: string }>;

// What was said or done with a lead. A Note linked to the lead in Twenty.
export type LeadNote = { id: string; title: string; text: string; createdAt: string };

export const VISIT_OUTCOMES = ['INTERESTED', 'NEEDS_FOLLOW_UP', 'NOT_INTERESTED', 'READY_TO_BOOK'] as const;

export type Visit = {
  id: string;
  scheduledAt: string | null;
  // RESCHEDULED is only ever set by hand in Twenty.
  status: 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED';
  outcome: (typeof VISIT_OUTCOMES)[number] | null;
  notes: string;
  lead: { id: string; name: string } | null;
  person: Lead['person'];
  project: { id: string; name: string } | null;
  agent: { id: string; name: string } | null;
};
export type NewVisit = {
  id: string;
  name: string;
  scheduledAt: string;
  leadId: string;
  personId: string | null;
  projectId: string | null;
  agentId: string;
};
export type VisitChanges = Partial<Pick<Visit, 'scheduledAt' | 'status' | 'outcome' | 'notes'> & { agentId: string }>;

export type BookingRecord = {
  id: string;
  name: string;
  bookingDate: string; // YYYY-MM-DD
  status: 'TOKEN_RECEIVED' | 'CONFIRMED' | 'CANCELLED';
  tokenAmountMicros: number;
  totalPriceMicros: number;
  unitId: string;
  leadId: string | null;
  personId: string;
};

// Everything the BFF needs from Twenty. Tests use an in-memory version.
export interface Twenty {
  // code: from the authenticator app, for accounts with two-factor sign-in.
  login(email: string, password: string, code?: string): Promise<Member>;
  listMembers(): Promise<{ id: string; name: string }[]>;
  memberExists(id: string): Promise<boolean>;
  listUnits(): Promise<TwentyUnit[]>;
  getUnit(id: string): Promise<TwentyUnit | null>;
  setUnitStatus(id: string, status: UnitStatus, holdExpiresAt: Date | null): Promise<void>;
  // Safe to repeat: the caller chooses the id, a second call updates.
  savePerson(person: { id: string; name: string; phone: string }): Promise<void>;
  saveBooking(booking: BookingRecord): Promise<void>;
  // Only this owner's leads, or everyone's when ownerId is null.
  listOpenLeads(ownerId: string | null): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | null>;
  // The person with this phone number, and a lead of theirs that is still open.
  findBuyer(phone: string): Promise<{ personId: string | null; openLead: Lead | null }>;
  createLead(lead: NewLead): Promise<void>;
  updateLead(id: string, changes: LeadChanges): Promise<void>;
  // Newest first.
  listNotes(leadId: string): Promise<LeadNote[]>;
  // Safe to repeat, like savePerson.
  saveNote(leadId: string, note: Omit<LeadNote, 'createdAt'>): Promise<void>;
  listProjects(): Promise<{ id: string; name: string }[]>;
  // Everything still scheduled, plus visits of any status since the given time.
  // Only this agent's, or everyone's when agentId is null.
  listVisits(agentId: string | null, since: Date): Promise<Visit[]>;
  getVisit(id: string): Promise<Visit | null>;
  // Safe to repeat, like savePerson.
  saveVisit(visit: NewVisit): Promise<void>;
  updateVisit(id: string, changes: VisitChanges): Promise<void>;
}
export const TWENTY = Symbol('TWENTY');
