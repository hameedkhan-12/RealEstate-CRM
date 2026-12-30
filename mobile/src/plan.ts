import type { Installment } from './api';

export type PlanInput = {
  due: number; // still to pay after the token
  down: number;
  possession: number;
  count: number;
  everyMonths: number;
  start: string; // YYYY-MM-DD
};

// Same day of a later month; the 31st becomes the last day of a short month.
export const addMonths = (day: string, months: number): string => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
};

// Down payment, equal installments, then an amount on possession. Installments
// are whole thousands; the last one takes the remainder, so the sum is exact.
export const makePlan = ({ due, down, possession, count, everyMonths, start }: PlanInput): Installment[] => {
  const rest = due - down - possession;
  if (rest < 0) throw new Error('Down payment and possession are more than the amount due.');
  if (rest > 0 && count < 1) throw new Error('Add at least one installment.');
  const each = Math.floor(rest / Math.max(count, 1) / 1000) * 1000 || Math.floor(rest / Math.max(count, 1));
  if (rest > 0 && each < 1) throw new Error('Too many installments for this amount.');
  const plan: Installment[] = [];
  if (down) plan.push({ label: 'Down payment', dueOn: start, amount: down });
  const first = down ? 1 : 0;
  const n = rest > 0 ? count : 0;
  for (let i = 0; i < n; i++) {
    plan.push({
      label: `Installment ${i + 1}`, dueOn: addMonths(start, (i + first) * everyMonths),
      amount: i === n - 1 ? rest - each * (n - 1) : each,
    });
  }
  if (possession) plan.push({ label: 'On possession', dueOn: addMonths(start, (n + first) * everyMonths), amount: possession });
  return plan;
};
