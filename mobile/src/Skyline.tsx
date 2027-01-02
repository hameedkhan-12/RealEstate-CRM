import type { Unit } from './api';
import { toBuildings, type Building } from './buildings';

const W = 13, H = 16, GAP = 7, SIDE = 9; // one window, and the shaded side wall
const MAX_FLOORS = 16, MAX_WIDE = 10, MAX_LAND = 12, MAX_BUILDINGS = 8; // a picture, not the full list

const widthOf = (b: Building) => {
  const block = b.widest ? Math.min(b.widest, MAX_WIDE) * (W + GAP) + GAP + SIDE : 0;
  return block + Math.min(b.land.length, MAX_LAND) * 24 + (block && b.land.length ? 8 : 0);
};

// Your real units as a street at night. A lit window is a unit you can sell.
export const Skyline = ({ units }: { units: Unit[] }) => {
  const buildings = toBuildings(units).slice(0, MAX_BUILDINGS);
  const tallest = Math.max(3, ...buildings.map((b) => Math.min(b.floors.length, MAX_FLOORS)));
  const ground = tallest * (H + GAP) + 34;
  let x = 10;
  const placed = buildings.map((b) => {
    const at = x;
    x += widthOf(b) + 18;
    return { b, at };
  });
  return (
    <svg className="skyline" viewBox={`0 0 ${x} ${ground + 12}`} preserveAspectRatio="xMidYMax meet" aria-hidden>
      {placed.map(({ b, at }) => {
        const floors = b.floors.slice(0, MAX_FLOORS);
        const block = b.widest ? Math.min(b.widest, MAX_WIDE) * (W + GAP) + GAP : 0;
        const top = ground - floors.length * (H + GAP) - GAP - 4;
        return (
          <g key={b.id} transform={`translate(${at} 0)`}>
            {block > 0 && (
              <>
                <path className="wall" d={`M0 ${top}h${block}V${ground}H0z`} />
                <path className="shade" d={`M${block} ${top}l${SIDE} 7V${ground}H${block}z`} />
                <path className="edge" d={`M-2 ${top - 4}h${block + 4}v4H-2z`} />
                <path className="edge" d={`M${block * 0.62} ${top - 4}v-10h12v10z`} />
              </>
            )}
            {floors.map((f, row) => f.units.slice(0, MAX_WIDE).map((u, col) => (
              <rect key={u.id} className={`lamp ${u.status.toLowerCase()}`} x={GAP + col * (W + GAP)} y={top + GAP + row * (H + GAP)}
                width={W} height={H} rx="1.5" style={{ animationDelay: `${(row * 3 + col * 5 + at) % 23 * 30}ms` }} />
            )))}
            {b.land.slice(0, MAX_LAND).map((u, i) => {
              const left = (block ? block + SIDE + 8 : 0) + i * 24;
              return u.unitType === 'PLOT' ? (
                <path key={u.id} className={`lamp ${u.status.toLowerCase()}`} d={`M${left + 3} ${ground - 7}h14l3 6h-20z`} />
              ) : (
                <g key={u.id}>
                  <path className="wall" d={`M${left} ${ground - 15}h20V${ground}h-20z`} />
                  <path className="edge" d={`M${left - 2} ${ground - 15}l12-11 12 11z`} />
                  <rect className={`lamp ${u.status.toLowerCase()}`} x={left + 6} y={ground - 11} width="8" height="7" rx="1" />
                </g>
              );
            })}
          </g>
        );
      })}
      <path className="edge" d={`M0 ${ground}h${x}v2H0z`} />
    </svg>
  );
};
