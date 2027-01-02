import { Controller, Get, Inject } from '@nestjs/common';

import { Me } from '../auth/auth.http.js';
import { Db } from '../db/db.js';
import { leadView } from '../leads/leads.controller.js';
import { PaymentsService } from '../payments/payments.service.js';
import { MICROS } from '../reservations/reservation.js';
import { ReservationsService } from '../reservations/reservations.service.js';
import { endOfToday, monthStart, startOf } from '../time.js';
import { TWENTY, type Member, type Twenty } from '../twenty/types.js';
import { UnitsService } from '../units/units.service.js';

type Sales = { agentId: string; agentName: string; holds: number; bookings: number; value: number };

// Everything that needs attention today, in one request.
@Controller('api/home')
export class HomeController {
  constructor(
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(Db) private readonly db: Db,
    @Inject(ReservationsService) private readonly reservations: ReservationsService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
    @Inject(UnitsService) private readonly units: UnitsService,
  ) {}

  @Get()
  async home(@Me() me: Member) {
    const manager = me.role === 'MANAGER';
    const mine = manager ? null : me.id;
    const [leads, visits, reservations, overduePayments, dueByMonth, units, sales] = await Promise.all([
      this.twenty.listOpenLeads(mine),
      this.twenty.listVisits(mine, new Date()),
      this.reservations.list(me),
      this.payments.overdue(me),
      this.payments.dueByMonth(me),
      manager ? this.units.list() : [],
      this.sales(mine),
    ]);
    const now = Date.now();
    const tonight = endOfToday().getTime();
    const due = leads.filter((l) => l.nextFollowUpAt && Date.parse(l.nextFollowUpAt) < tonight);

    const count: Record<string, number> = {};
    for (const u of units) count[u.status] = (count[u.status] ?? 0) + 1;

    const team = new Map(sales.map((s) => [s.agentId, { ...s, leads: 0, late: 0 }]));
    for (const { owner, nextFollowUpAt } of leads) {
      const id = owner?.id ?? '';
      const row = team.get(id) ?? {
        agentId: id, agentName: owner?.name || 'Unassigned', holds: 0, bookings: 0, value: 0, leads: 0, late: 0,
      };
      row.leads++;
      if (nextFollowUpAt && Date.parse(nextFollowUpAt) < now) row.late++;
      team.set(id, row);
    }
    const own = team.get(me.id);
    return {
      followUps: due.map(leadView),
      visits: visits.filter((v) => v.status === 'SCHEDULED' && v.scheduledAt && Date.parse(v.scheduledAt) < tonight),
      holds: reservations.filter((r) => r.status === 'HELD' && r.agentId === me.id),
      approvals: reservations.filter((r) => r.status === 'PENDING'),
      overduePayments,
      dueByMonth,
      month: manager
        ? { bookings: sales.reduce((n, s) => n + s.bookings, 0), value: sales.reduce((n, s) => n + s.value, 0) }
        : { bookings: own?.bookings ?? 0, value: own?.value ?? 0 },
      openLeads: leads.length,
      units: manager ? count : null,
      team: manager ? [...team.values()].sort((a, b) => b.value - a.value || b.leads - a.leads) : null,
    };
  }

  // Confirmed bookings made this month, and holds running now.
  private async sales(agentId: string | null): Promise<Sales[]> {
    const { rows } = await this.db.pool.query<Sales>(
      `SELECT agent_id AS "agentId", max(agent_name) AS "agentName",
         count(*) FILTER (WHERE status = 'HELD')::int AS holds,
         count(*) FILTER (WHERE status = 'CONFIRMED')::int AS bookings,
         coalesce(sum(total_price_micros) FILTER (WHERE status = 'CONFIRMED') / ${MICROS}, 0)::float8 AS value
       FROM reservation
       WHERE ((status = 'HELD' AND hold_expires_at > now()) OR (status = 'CONFIRMED' AND booked_at >= $2))
         AND ($1::uuid IS NULL OR agent_id = $1)
       GROUP BY agent_id`, [agentId, startOf(monthStart())]);
    return rows;
  }
}
