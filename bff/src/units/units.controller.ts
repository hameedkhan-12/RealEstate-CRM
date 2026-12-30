import { Controller, Get, Inject } from '@nestjs/common';

import { Me } from '../auth/auth.http.js';
import { MICROS } from '../reservations/reservation.js';
import type { Member } from '../twenty/types.js';
import { UnitsService } from './units.service.js';

@Controller('api/units')
export class UnitsController {
  constructor(@Inject(UnitsService) private readonly units: UnitsService) {}

  @Get()
  async list(@Me() me: Member) {
    return (await this.units.list()).map(({ priceMicros, active, ...unit }) => ({
      ...unit,
      price: priceMicros === null ? null : priceMicros / MICROS,
      // Everyone sees who has a unit, never another agent's buyer details.
      reservation: active && {
        id: active.id,
        status: active.status,
        agentName: active.agentName,
        mine: active.agentId === me.id,
        holdExpiresAt: active.holdExpiresAt,
      },
    }));
  }
}
