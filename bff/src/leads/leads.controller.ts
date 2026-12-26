import { Body, Controller, Get, Inject, Param, Patch } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import { errors } from '../errors.js';
import { LEAD_STAGES, LOST_REASONS, TWENTY, type Member, type Twenty } from '../twenty/types.js';
import { parse } from '../validate.js';

const changes = z
  .object({
    stage: z.enum(LEAD_STAGES),
    nextFollowUpAt: z.iso.datetime({ offset: true }).nullable(),
    lostReason: z.enum(LOST_REASONS),
  })
  .partial()
  .refine((c) => Object.keys(c).length > 0, 'Nothing to change')
  .refine((c) => c.stage !== 'LOST' || c.lostReason, 'Choose why the lead was lost');

@Controller('api/leads')
export class LeadsController {
  constructor(@Inject(TWENTY) private readonly twenty: Twenty) {}

  // Agents get only the leads they own, enforced here rather than by Twenty's
  // paid row-level rules.
  @Get()
  list(@Me() me: Member) {
    return this.twenty.listOpenLeads(me.role === 'MANAGER' ? null : me.id);
  }

  @Patch(':id')
  async update(@Me() me: Member, @Param('id') rawId: string, @Body() body: unknown) {
    const id = parse(z.uuid(), rawId);
    const change = parse(changes, body);
    const lead = await this.twenty.getLead(id);
    if (!lead || (me.role !== 'MANAGER' && lead.owner?.id !== me.id)) throw errors.notFound('Lead');
    await this.twenty.updateLead(id, change);
    return { ...lead, ...change };
  }
}
