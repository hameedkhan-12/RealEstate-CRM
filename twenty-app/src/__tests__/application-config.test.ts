import { describe, expect, it } from 'vitest';

import { BOOKING, PROJECT, SITE_VISIT, TOWER, UNIT, VIEWS } from 'src/constants/ids';
import * as options from 'src/constants/options';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const collect = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : value && typeof value === 'object'
      ? Object.values(value).flatMap(collect)
      : [];

describe('stable identifiers', () => {
  it('are unique UUID v4 values', async () => {
    const all = collect(await import('src/constants/ids')).filter((v) => v.includes('-'));
    expect(all.length).toBeGreaterThan(100);
    for (const id of all) expect(id).toMatch(UUID_V4);
    expect(new Set(all).size).toBe(all.length);
  });

  it('cover every custom object', () => {
    for (const o of [PROJECT, TOWER, UNIT, SITE_VISIT, BOOKING]) expect(o.object).toMatch(UUID_V4);
    expect(Object.keys(VIEWS)).toHaveLength(10);
  });
});

describe('select options', () => {
  it('have unique upper-case values', () => {
    for (const [name, specs] of Object.entries(options)) {
      const values = specs.map(([value]) => value);
      expect(new Set(values).size, name).toBe(values.length);
      for (const v of values) expect(v, name).toMatch(/^[A-Z][A-Z0-9_]*$/);
    }
  });

  it('keep the pipeline in kanban order', () => {
    expect(options.PIPELINE_STAGE.map(([v]) => v)).toEqual([
      'NEW_LEAD', 'CONTACTED', 'QUALIFIED', 'SITE_VISIT_SCHEDULED',
      'SITE_VISIT_DONE', 'NEGOTIATION', 'BOOKED', 'LOST',
    ]);
  });
});
