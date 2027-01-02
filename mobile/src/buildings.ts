import type { Unit } from './api';

export type Building = {
  id: string;
  name: string;
  project: string | null; // when the building is a tower in a project
  floors: { floor: number; units: Unit[] }[]; // top floor first
  land: Unit[]; // plots, villas and units without a floor
  widest: number; // most units on one floor
};

const byName = (a: Unit, b: Unit) => a.name.localeCompare(b.name, 'en', { numeric: true });

// Units as they stand on the site: by tower (or project), then floor.
export const toBuildings = (units: Unit[]): Building[] => {
  const groups = new Map<string, Unit[]>();
  for (const unit of units) {
    const id = unit.tower?.id ?? unit.project?.id ?? 'other';
    groups.set(id, [...(groups.get(id) ?? []), unit]);
  }
  return [...groups].map(([id, members]) => {
    const { tower, project } = members[0]!;
    const numbers = [...new Set(members.flatMap((u) => u.floor ?? []))].sort((a, b) => b - a);
    const floors = numbers.map((floor) => ({ floor, units: members.filter((u) => u.floor === floor).sort(byName) }));
    return {
      id, floors,
      name: tower?.name ?? project?.name ?? 'Other units',
      project: tower ? project?.name ?? null : null,
      land: members.filter((u) => u.floor === null).sort(byName),
      widest: Math.max(0, ...floors.map((f) => f.units.length)),
    };
  }).sort((a, b) => b.floors.length - a.floors.length || a.name.localeCompare(b.name));
};

export const floorName = (floor: number) => (floor === 0 ? 'G' : floor < 0 ? `B${-floor}` : String(floor));
