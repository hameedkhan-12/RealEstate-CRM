import { describe, expect, it } from 'vitest';

import type { Visit } from './api';
import { groupVisits, initials, label, monthName, pkr, shortPkr, timeLeft, toInput } from './format';

describe('format', () => {
  it('shows prices in lakh and crore', () => {
    expect(pkr(25_000_000)).toBe('Rs 2.5 crore');
    expect(pkr(8_500_000)).toBe('Rs 85 lakh');
    expect(pkr(50_000)).toBe('Rs 50,000');
    expect(pkr(null)).toBe('Price on request');
    expect([shortPkr(25_000_000), shortPkr(8_500_000), shortPkr(null)]).toEqual(['2.5 Cr', '85 Lac', 'Ask']);
  });
  it('shortens names and months', () => {
    expect([initials('Ali Raza'), initials('محمد عثمان'), initials(' ')]).toEqual(['AR', 'م', '?']);
    expect(monthName('2027-01')).toBe('Jan');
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
  it('groups visits by what the agent must do', () => {
    const visit = (id: string, at: Date | null, status = 'SCHEDULED') =>
      ({ id, scheduledAt: at?.toISOString() ?? null, status }) as Visit;
    const groups = groupVisits([
      visit('past', new Date(2026, 11, 26, 9)), visit('today', new Date(2026, 11, 26, 23, 59)),
      visit('tomorrow', new Date(2026, 11, 27)), visit('no time', null),
      visit('done', new Date(2026, 11, 26, 9), 'COMPLETED'),
    ], new Date(2026, 11, 26, 12));
    expect(groups.map((g) => [g.title, g.visits.map((v) => v.id)])).toEqual([
      ['Needs a result', ['past']], ['Today', ['today']],
      ['Upcoming', ['tomorrow', 'no time']], ['Finished', ['done']],
    ]);
  });
});
