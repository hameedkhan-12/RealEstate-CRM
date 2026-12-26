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
  owner: { id: string; name: string } | null;
  person: { id: string; name: string; phone: string | null } | null;
};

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
    throw new ApiError('OFFLINE', 'No connection. Check your internet and try again.');
  }
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;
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
  login: (email: string, password: string) => request<Me>('POST', '/login', { email, password }),
  logout: () => request<null>('POST', '/logout'),
  units: () => request<Unit[]>('GET', '/units'),
  reservations: () => request<Reservation[]>('GET', '/reservations'),
  hold: (unitId: string) => request<Reservation>('POST', '/reservations', { unitId }),
  release: (id: string) => request<Reservation>('POST', `/reservations/${id}/release`),
  book: (id: string, form: BookingForm) => request<Reservation>('POST', `/reservations/${id}/book`, form),
  confirm: (id: string) => request<Reservation>('POST', `/reservations/${id}/confirm`),
  cancel: (id: string, reason: string) => request<Reservation>('POST', `/reservations/${id}/cancel`, { reason }),
  leads: () => request<Lead[]>('GET', '/leads'),
  updateLead: (id: string, change: { stage?: string; nextFollowUpAt?: string | null; lostReason?: string }) =>
    request<Lead>('PATCH', `/leads/${id}`, change),
};
