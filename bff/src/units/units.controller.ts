import { Controller, Get, Inject } from '@nestjs/common';

import { Me } from '../auth/auth.http.js';
import { Db } from '../db/db.js';
import { COLUMNS, isActive, MICROS, unitStatus, type Reservation } from '../reservations/reservation.js';
import type { Member } from '../twenty/types.js';
import { UnitsCache } from './units.cache.js';

@Controller('api/units')
export class UnitsController {
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(UnitsCache) private readonly cache: UnitsCache,
  ) {}

  @Get()
  async list(@Me() me: Member) {
    const units = await this.cache.get();
    const { rows } = await this.db.pool.query<Reservation>(
      `SELECT DISTINCT ON (unit_id) ${COLUMNS} FROM reservation
       ORDER BY unit_id, (status IN ('HELD','PENDING','CONFIRMED')) DESC, created_at DESC`,
    );
    const latest = new Map(rows.map((r) => [r.unitId, r]));

    return units.map(({ priceMicros, ...unit }) => {
      const reservation = latest.get(unit.id);
      const active = reservation && isActive(reservation.status) ? reservation : null;
      return {
        ...unit,
        price: priceMicros === null ? null : priceMicros / MICROS,
        status: unitStatus(unit.status, reservation),
        // Everyone sees who has a unit, never another agent's buyer details.
        reservation: active && {
          id: active.id,
          status: active.status,
          agentName: active.agentName,
          mine: active.agentId === me.id,
          holdExpiresAt: active.holdExpiresAt,
        },
      };
    });
  }
}
