// Office days are Pakistan days (UTC+5, no daylight saving), wherever the
// server runs.
const OFFSET_MS = 5 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

export const today = (now = Date.now()) => new Date(now + OFFSET_MS).toISOString().slice(0, 10);
export const monthStart = (now = Date.now()) => `${today(now).slice(0, 7)}-01`;
export const startOf = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET_MS);
export const endOfToday = (now = Date.now()) => new Date(startOf(today(now)).getTime() + DAY_MS);

// "2026-12-30", 3 -> 2026-12, 2027-01, 2027-02
export const monthsFrom = (day: string, count: number) => {
  const [year, month] = day.split('-').map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - 1 + i, 1)).toISOString().slice(0, 7));
};
