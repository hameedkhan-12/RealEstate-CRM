import { describe, expect, it } from 'vitest';

import { addMonths, makePlan } from './plan';

const sum = (plan: { amount: number }[]) => plan.reduce((n, i) => n + i.amount, 0);

describe('payment plan', () => {
  it('always adds up exactly', () => {
    for (const due of [9_999_999, 16_500_000, 12_345]) {
      for (const count of [1, 7, 12, 48]) {
        const plan = makePlan({ due, down: 1000, possession: 2000, count, everyMonths: 3, start: '2026-01-31' });
        expect(sum(plan)).toBe(due);
        expect(plan.every((i) => i.amount > 0)).toBe(true);
        expect(plan).toHaveLength(count + 2);
      }
    }
  });
  it('spreads dates and keeps month ends', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    const plan = makePlan({ due: 3000, down: 0, possession: 1000, count: 2, everyMonths: 1, start: '2026-01-10' });
    expect(plan.map((i) => i.dueOn)).toEqual(['2026-01-10', '2026-02-10', '2026-03-10']);
  });
  it('refuses impossible plans', () => {
    const input = { due: 1000, down: 900, possession: 200, count: 1, everyMonths: 1, start: '2026-01-10' };
    expect(() => makePlan(input)).toThrow(/more than/);
    expect(() => makePlan({ ...input, down: 0, count: 0 })).toThrow(/installment/);
    expect(makePlan({ ...input, down: 800, count: 0 })).toHaveLength(2);
  });
});
