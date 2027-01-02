import type { Visit } from './api';

const plain = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });

// Prices the way agents say them: 2.5 crore, 85 lakh.
export const pkr = (rupees: number | null): string => {
  if (rupees === null) return 'Price on request';
  if (rupees >= 10_000_000) return `Rs ${short.format(rupees / 10_000_000)} crore`;
  if (rupees >= 100_000) return `Rs ${short.format(rupees / 100_000)} lakh`;
  return `Rs ${plain.format(rupees)}`;
};
// For tight spaces: 2.5 Cr, 85 Lac.
export const shortPkr = (rupees: number | null): string => {
  if (rupees === null) return 'Ask';
  if (rupees >= 10_000_000) return `${short.format(rupees / 10_000_000)} Cr`;
  if (rupees >= 100_000) return `${short.format(rupees / 100_000)} Lac`;
  return plain.format(rupees);
};
export const exactPkr = (rupees: number) => `Rs ${plain.format(rupees)}`;

// "SITE_VISIT_DONE" -> "Site visit done"
export const label = (value: string) => {
  if (value === 'WHATSAPP') return 'WhatsApp';
  const words = value.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const timeLeft = (until: string, now = Date.now()): string => {
  const minutes = Math.floor((new Date(until).getTime() - now) / 60_000);
  if (minutes < 0) return 'expired';
  if (minutes < 60) return `${minutes} min left`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min left`;
};

export const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

// 2026-12-30 -> 30 Dec 2026, without shifting the day by time zone.
export const onDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
export const todayInput = () => toInput(new Date().toISOString()).slice(0, 10);

// ISO time to the local value a datetime-local input expects.
export const toInput = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export const initials = (name: string) => {
  const letters = name.trim().split(/\s+/).map((word) => [...word][0] ?? '');
  // Two Urdu letters would join up and read as a word, so only Latin names get two.
  return letters.slice(0, /^[a-z]/i.test(letters[0]!) ? 2 : 1).join('').toUpperCase() || '?';
};

export const greeting = (now = new Date()) =>
  now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';

// "2027-01" -> "Jan"
export const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short' });

// Past visits still marked scheduled come first: they need a result.
export const groupVisits = (visits: Visit[], now = new Date()) => {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const groupOf = (v: Visit) => {
    if (v.status !== 'SCHEDULED') return 'Finished';
    if (!v.scheduledAt) return 'Upcoming';
    const at = new Date(v.scheduledAt);
    return at < now ? 'Needs a result' : at < tomorrow ? 'Today' : 'Upcoming';
  };
  return ['Needs a result', 'Today', 'Upcoming', 'Finished']
    .map((title) => ({ title, visits: visits.filter((v) => groupOf(v) === title) }))
    .filter((group) => group.visits.length > 0);
};
