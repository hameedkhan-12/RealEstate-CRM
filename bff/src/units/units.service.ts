import { Inject, Injectable } from '@nestjs/common';

import { Db } from '../db/db.js';
import { COLUMNS, isActive, unitStatus, type Reservation } from '../reservations/reservation.js';
import type { TwentyUnit } from '../twenty/types.js';
import { UnitsCache } from './units.cache.js';

export type UnitNow = TwentyUnit & { active: Reservation | null };

@Injectable()
export class UnitsService {
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(UnitsCache) private readonly cache: UnitsCache,
  ) {}

  // Units as Twenty knows them, with the status our reservations give them.
  async list(): Promise<UnitNow[]> {
    const units = await this.cache.get();
    const { rows } = await this.db.pool.query<Reservation>(
      `SELECT DISTINCT ON (unit_id) ${COLUMNS} FROM reservation
       ORDER BY unit_id, (status IN ('HELD','PENDING','CONFIRMED')) DESC, created_at DESC`,
    );
    const latest = new Map(rows.map((r) => [r.unitId, r]));
    return units.map((unit) => {
      const reservation = latest.get(unit.id);
      return {
        ...unit,
        status: unitStatus(unit.status, reservation),
        active: reservation && isActive(reservation.status) ? reservation : null,
      };
    });
  }
}
