import { randomUUID } from 'node:crypto';

import { Body, Controller, Get, Inject, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import { Db } from '../db/db.js';
import { errors } from '../errors.js';
import {
  LEAD_SOURCES, LEAD_STAGES, LOST_REASONS, TEMPERATURES, TWENTY, type Member, type Twenty,
} from '../twenty/types.js';
import { parse, phone } from '../validate.js';

const newLead = z.object({
  name: z.string().trim().min(2).max(120),
  phone,
  source: z.enum(LEAD_SOURCES),
  temperature: z.enum(TEMPERATURES).nullable().default(null),
  projectId: z.uuid().nullable().default(null),
});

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
  constructor(
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(Db) private readonly db: Db,
  ) {}

  // Agents get only the leads they own, enforced here rather than by Twenty's
  // paid row-level rules.
  @Get()
  list(@Me() me: Member) {
    return this.twenty.listOpenLeads(me.role === 'MANAGER' ? null : me.id);
  }

  // A buyer has one open lead at a time, so two agents never chase the same one.
  @Post()
  async create(@Me() me: Member, @Body() body: unknown) {
    const lead = parse(newLead, body);
    if (lead.projectId && !(await this.twenty.listProjects()).some((p) => p.id === lead.projectId)) {
      throw errors.notFound('Project');
    }
    return this.db.tx(async (c) => {
      // Same number at the same moment: the second waits, then sees the first.
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`lead:${lead.phone}`]);
      const { personId: known, openLead } = await this.twenty.findBuyer(lead.phone);
      if (openLead) {
        const { owner } = openLead;
        throw errors.leadExists(
          owner?.id === me.id ? 'This buyer is already in your leads.'
            : owner ? `This buyer already has an open lead with ${owner.name || 'another agent'}.`
              : 'This buyer already has an open lead with no agent. Ask a manager to assign it.',
        );
      }
      const personId = known ?? randomUUID();
      if (!known) await this.twenty.savePerson({ id: personId, name: lead.name, phone: lead.phone });
      const id = randomUUID();
      const { name, source, temperature, projectId } = lead;
      await this.twenty.createLead({ id, name, source, temperature, projectId, personId, ownerId: me.id });
      return this.twenty.getLead(id);
    });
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
