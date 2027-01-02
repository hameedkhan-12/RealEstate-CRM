import { forget, recall, remember } from './offline';

export type Me = { id: string; name: string; role: 'AGENT' | 'MANAGER' };

export type Unit = {
  id: string;
  name: string;
  status: 'AVAILABLE' | 'HELD' | 'BOOKED' | 'SOLD' | 'BLOCKED';
  unitType: string | null;
  floor: number | null;
  bedrooms: number | null;
  areaSqft: number | null;
  facing: string | null;
  price: number | null;
  project: { id: string; name: string } | null;
  tower: { id: string; name: string } | null;
  reservation: {
    id: string;
    status: 'HELD' | 'PENDING' | 'CONFIRMED';
    agentName: string;
    mine: boolean;
    holdExpiresAt: string;
  } | null;
};

export type Reservation = {
  id: string;
  unitId: string;
  unitName: string;
  status: 'HELD' | 'PENDING' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED' | 'CANCELLED';
  agentId: string;
  agentName: string;
  holdExpiresAt: string;
  buyerName: string | null;
  buyerPhone: string | null;
  tokenAmount: number | null;
  totalPrice: number | null;
  cancelReason: string | null;
  syncing: boolean;
};

export type Lead = {
  id: string;
  name: string;
  stage: string;
  temperature: string | null;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  source: string | null;
  budget: number | null;
  unitTypes: string[];
  project: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
  person: { id: string; name: string; phone: string | null } | null;
};

export type LeadChange = Partial<{
  name: string;
  stage: string;
  nextFollowUpAt: string | null;
  lostReason: string;
  temperature: string | null;
  budget: number | null;
  unitTypes: string[];
  projectId: string | null;
  ownerId: string;
}>;
export type Note = { id: string; title: string; text: string; createdAt: string };
export type NewNote = { id: string; kind: string; text: string; nextFollowUpAt?: string };

export type Installment = { label: string; dueOn: string; amount: number };
export type Statement = {
  reservationId: string;
  total: number;
  token: number;
  received: number;
  balance: number;
  overdue: number;
  installments: (Installment & { seq: number; paid: number; status: 'PAID' | 'OVERDUE' | 'DUE' })[];
  payments: (NewPayment & { recordedBy: string; voidReason: string | null })[];
};
export type NewPayment = { id: string; amount: number; paidOn: string; method: string; reference: string };

export type Home = {
  followUps: Lead[];
  visits: Visit[];
  holds: Reservation[];
  approvals: Reservation[];
  overduePayments: {
    reservationId: string; unitName: string; buyerName: string; buyerPhone: string; agentName: string;
    amount: number; since: string;
  }[];
  dueByMonth?: { month: string; amount: number }[]; // missing in a copy saved by an older version
  month: { bookings: number; value: number };
  openLeads: number;
  units: Partial<Record<Unit['status'], number>> | null;
  team: { agentId: string; agentName: string; leads: number; late: number; holds: number; bookings: number; value: number }[] | null;
};

export type NewLead = {
  name: string;
  phone: string;
  source: string;
  temperature: string | null;
  projectId: string | null;
};

export type Visit = {
  id: string;
  scheduledAt: string | null;
  status: 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED';
  outcome: string | null;
  notes: string;
  lead: { id: string; name: string } | null;
  person: Lead['person'];
  project: { id: string; name: string } | null;
  agent: { id: string; name: string } | null;
};
export type VisitChange =
  | { scheduledAt: string }
  | { status: 'COMPLETED'; outcome: string; notes?: string }
  | { status: 'NO_SHOW' | 'CANCELLED'; notes?: string };

export class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export const SIGNED_OUT = 'app:signed-out';

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    const saved = method === 'GET' ? await recall(path) : null;
    if (saved) return saved.data as T;
    throw new ApiError('OFFLINE', 'No connection. Check your internet and try again.');
  }
  const text = await response.text().catch(() => '');
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not from our server, for example a Wi-Fi sign-in page.
  }
  if (response.ok && (data !== null || !text)) {
    if (method === 'GET') await remember(path, text);
    return data as T;
  }
  if (data?.code === 'SIGNED_OUT') await forget();
  if (data?.code === 'SIGNED_OUT') window.dispatchEvent(new Event(SIGNED_OUT));
  throw new ApiError(data?.code ?? 'ERROR', data?.message ?? 'Something went wrong. Please try again.');
};

export type BookingForm = {
  buyerName: string;
  buyerPhone: string;
  tokenAmount: number;
  totalPrice: number;
  leadId?: string;
};

export const api = {
  me: () => request<Me>('GET', '/me'),
  login: async (email: string, password: string, code?: string) => {
    await forget();
    return request<Me>('POST', '/login', { email, password, ...(code ? { code } : {}) });
  },
  logout: async () => {
    await request<null>('POST', '/logout');
    await forget();
  },
  home: () => request<Home>('GET', '/home'),
  units: () => request<Unit[]>('GET', '/units'),
  reservations: () => request<Reservation[]>('GET', '/reservations'),
  hold: (unitId: string) => request<Reservation>('POST', '/reservations', { unitId }),
  release: (id: string) => request<Reservation>('POST', `/reservations/${id}/release`),
  book: (id: string, form: BookingForm) => request<Reservation>('POST', `/reservations/${id}/book`, form),
  confirm: (id: string) => request<Reservation>('POST', `/reservations/${id}/confirm`),
  cancel: (id: string, reason: string) => request<Reservation>('POST', `/reservations/${id}/cancel`, { reason }),
  statement: (id: string) => request<Statement>('GET', `/reservations/${id}/payments`),
  setPlan: (id: string, installments: Installment[]) =>
    request<Statement>('PUT', `/reservations/${id}/plan`, { installments }),
  recordPayment: (id: string, payment: NewPayment) =>
    request<Statement>('POST', `/reservations/${id}/payments`, payment),
  voidPayment: (id: string, paymentId: string, reason: string) =>
    request<Statement>('POST', `/reservations/${id}/payments/${paymentId}/void`, { reason }),
  notifications: () => request<{ publicKey: string | null }>('GET', '/notifications'),
  subscribe: (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    request<null>('POST', '/notifications', subscription),
  unsubscribe: (endpoint: string) => request<null>('DELETE', '/notifications', { endpoint }),
  members: () => request<{ id: string; name: string }[]>('GET', '/members'),
  notes: (leadId: string) => request<Note[]>('GET', `/leads/${leadId}/notes`),
  addNote: (leadId: string, note: NewNote) => request<Note[]>('POST', `/leads/${leadId}/notes`, note),
  leads: () => request<Lead[]>('GET', '/leads'),
  addLead: (lead: NewLead) => request<Lead>('POST', '/leads', lead),
  updateLead: (id: string, change: LeadChange) =>
    request<Lead>('PATCH', `/leads/${id}`, change),
  projects: () => request<{ id: string; name: string }[]>('GET', '/projects'),
  visits: () => request<Visit[]>('GET', '/visits'),
  scheduleVisit: (visit: { id: string; leadId: string; scheduledAt: string; projectId: string | null }) =>
    request<Visit>('POST', '/visits', visit),
  updateVisit: (id: string, change: VisitChange) => request<Visit>('PATCH', `/visits/${id}`, change),
};
