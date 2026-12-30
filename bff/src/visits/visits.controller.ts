import { Body, Controller, Get, Inject, Logger, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import { errors } from '../errors.js';
import { NotifyService } from '../notify/notify.service.js';
import { LEAD_STAGES, TWENTY, VISIT_OUTCOMES, type Member, type Twenty, type Visit } from '../twenty/types.js';
import { parse } from '../validate.js';

const HISTORY_MS = 7 * 24 * 3_600_000;

const future = z.iso
  .datetime({ offset: true })
  .refine((at) => new Date(at).getTime() > Date.now(), 'Choose a time in the future');
const notes = z.string().trim().max(2000).optional();

// The app picks the id, so sending the same form twice makes one visit.
const newVisit = z.object({
  id: z.uuid(),
  leadId: z.uuid(),
  scheduledAt: future,
  projectId: z.uuid().nullable().default(null),
});
const change = z.union([
  z.strictObject({ scheduledAt: future }),
  z.strictObject({ status: z.literal('COMPLETED'), outcome: z.enum(VISIT_OUTCOMES), notes }),
  z.strictObject({ status: z.enum(['NO_SHOW', 'CANCELLED']), notes }),
]);

// Visits live only in Twenty: unlike units, nobody competes for them.
@Controller('api')
export class VisitsController {
  private readonly logger = new Logger('Visits');

  constructor(
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(NotifyService) private readonly notify: NotifyService,
  ) {}

  @Get('projects')
  projects() {
    return this.twenty.listProjects();
  }

  @Get('visits')
  list(@Me() me: Member) {
    return this.twenty.listVisits(me.role === 'MANAGER' ? null : me.id, new Date(Date.now() - HISTORY_MS));
  }

  @Post('visits')
  async schedule(@Me() me: Member, @Body() body: unknown) {
    const { id, leadId, scheduledAt, projectId } = parse(newVisit, body);
    const [lead, existing, projects] = await Promise.all([
      this.twenty.getLead(leadId),
      this.twenty.getVisit(id),
      projectId ? this.twenty.listProjects() : [],
    ]);
    if (!lead || (me.role !== 'MANAGER' && lead.owner?.id !== me.id)) throw errors.notFound('Lead');
    // Saving overwrites by id, so the id must be new or this same visit.
    if (existing && (existing.lead?.id !== leadId || !mayUse(me, existing))) throw errors.notFound('Visit');
    if (existing && existing.status !== 'SCHEDULED') throw errors.wrongState('This visit is already closed.');
    const project = projects.find((p) => p.id === projectId);
    if (projectId && !project) throw errors.notFound('Project');

    await this.twenty.saveVisit({
      id,
      name: `${project?.name ?? 'Site visit'} – ${lead.person?.name || lead.name}`,
      scheduledAt,
      leadId,
      personId: lead.person?.id ?? null,
      projectId,
      // A manager schedules for the lead's owner.
      agentId: lead.owner?.id ?? me.id,
    });
    if (lead.owner && lead.owner.id !== me.id && !existing) {
      void this.notify.toMember(lead.owner.id, {
        title: 'New site visit for you', body: lead.person?.name || lead.name, tab: 'visits',
      });
    }
    await this.moveLead(leadId, 'SITE_VISIT_SCHEDULED');
    return this.twenty.getVisit(id);
  }

  @Patch('visits/:id')
  async update(@Me() me: Member, @Param('id') rawId: string, @Body() body: unknown) {
    const id = parse(z.uuid(), rawId);
    const changes = parse(change, body);
    const visit = await this.twenty.getVisit(id);
    if (!visit || !mayUse(me, visit)) throw errors.notFound('Visit');
    // Repeating the same result is fine: it is how a half-finished save is retried.
    const repeated = 'status' in changes && changes.status === visit.status;
    if (visit.status !== 'SCHEDULED' && !repeated) throw errors.wrongState('This visit is already closed.');

    await this.twenty.updateVisit(id, changes);
    if ('outcome' in changes && visit.lead) await this.moveLead(visit.lead.id, 'SITE_VISIT_DONE');
    return { ...visit, ...changes };
  }

  // Forward only: a lead already negotiating, booked or lost stays there.
  private async moveLead(id: string, stage: (typeof LEAD_STAGES)[number]) {
    try {
      const lead = await this.twenty.getLead(id);
      if (lead && LEAD_STAGES.indexOf(lead.stage) < LEAD_STAGES.indexOf(stage)) {
        await this.twenty.updateLead(id, { stage });
      }
    } catch (error) {
      this.logger.warn(`Lead ${id} not moved to ${stage}: ${(error as Error).message}`);
      throw errors.leadNotMoved();
    }
  }
}

const mayUse = (me: Member, visit: Visit) => me.role === 'MANAGER' || visit.agent?.id === me.id;
