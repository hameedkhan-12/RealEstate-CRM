import { describe, expect, it } from 'vitest';

import type { Unit } from './api';
import { floorName, toBuildings } from './buildings';

const unit = (name: string, floor: number | null, tower: string | null, project: string | null = 'Heights') => ({
  id: name, name, floor, status: 'AVAILABLE', price: null, reservation: null,
  project: project && { id: project, name: project }, tower: tower && { id: tower, name: tower },
}) as Unit;

describe('buildings', () => {
  it('stacks floors top first, with units in number order', () => {
    const [a, land] = toBuildings([
      unit('A-110', 1, 'Tower A'), unit('A-102', 1, 'Tower A'), unit('A-201', 2, 'Tower A'), unit('Plot 2', null, null, 'Valley'),
    ]);
    expect(a!.floors.map((f) => [f.floor, f.units.map((u) => u.name)])).toEqual([[2, ['A-201']], [1, ['A-102', 'A-110']]]);
    expect(a).toMatchObject({ name: 'Tower A', project: 'Heights', widest: 2, land: [] });
    expect(land).toMatchObject({ name: 'Valley', project: null, floors: [], widest: 0 });
  });
  it('keeps every unit, even without a project', () => {
    expect(toBuildings([unit('X', null, null, null)])).toMatchObject([{ name: 'Other units', land: [{ name: 'X' }] }]);
  });
  it('names floors', () => expect([0, -1, 5].map(floorName)).toEqual(['G', 'B1', '5']));
});
