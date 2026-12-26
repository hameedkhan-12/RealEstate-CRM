import { describe, expect, it } from 'vitest';

import { label, pkr, timeLeft, toInput } from './format';

describe('format', () => {
  it('shows prices in lakh and crore', () => {
    expect(pkr(25_000_000)).toBe('Rs 2.5 crore');
    expect(pkr(8_500_000)).toBe('Rs 85 lakh');
    expect(pkr(50_000)).toBe('Rs 50,000');
    expect(pkr(null)).toBe('Price on request');
  });
  it('counts down holds', () => {
    const at = (minutes: number) => new Date(minutes * 60_000).toISOString();
    expect(timeLeft(at(90), 0)).toBe('1 h 30 min left');
    expect(timeLeft(at(5), 0)).toBe('5 min left');
    expect(timeLeft(at(-1), 0)).toBe('expired');
  });
  it('makes labels and keeps local input times intact', () => {
    expect(label('SITE_VISIT_DONE')).toBe('Site visit done');
    const iso = '2026-12-26T10:30:00.000Z';
    expect(new Date(toInput(iso)).toISOString()).toBe(iso);
  });
});
