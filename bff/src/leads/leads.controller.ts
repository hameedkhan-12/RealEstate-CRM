import { randomUUID } from 'node:crypto';

import { Body, Controller, Get, Inject, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import { Db } from '../db/db.js';
import { errors } from '../errors.js';
import { NotifyService } from '../notify/notify.service.js';
import { MICROS } from '../reservations/reservation.js';
import { idFrom } from '../twenty/twenty.client.js';
import {
  LEAD_SOURCES, LEAD_STAGES, LOST_REASONS, TEMPERATURES, TWENTY, UNIT_TYPES, type Lead, type LeadChanges,
  type Member, type Twenty,
} from '../twenty/types.js';
import { parse, phone, rupees } from '../validate.js';

const name = z.string().trim().min(2).max(120);
const projectId = z.uuid().nullable();
const followUp = z.iso.datetime({ offset: true }).nullable();

const newLead = z.object({
  name,
  phone,
  source: z.enum(LEAD_SOURCES),
  temperature: z.enum(TEMPERATURES).nullable().default(null),
  projectId: projectId.default(null),
});

const changes = z
  .object({
    name,
    stage: z.enum(LEAD_STAGES),
    nextFollowUpAt: followUp,
    lostReason: z.enum(LOST_REASONS),
    temperature: z.enum(TEMPERATURES).nullable(),
    budget: rupees.nullable(),
    unitTypes: z.array(z.enum(UNIT_TYPES)).max(UNIT_TYPES.length),
    projectId,
    ownerId: z.uuid(),
  })
  .partial()
  .refine((c) => Object.keys(c).length > 0, 'Nothing to change')
  .refine((c) => c.stage !== 'LOST' || c.lostReason, 'Choose why the lead was lost');

const KINDS = { CALL: 'Call', WHATSAPP: 'WhatsApp', MEETING: 'Meeting', NOTE: 'Note' } as const;
const newNote = z.object({
  id: z.uuid(),
  kind: z.enum(['CALL', 'WHATSAPP', 'MEETING', 'NOTE']),
  text: z.string().trim().min(1, 'Write what was discussed').max(4000),
  nextFollowUpAt: followUp.optional(),
});

export const leadView = ({ budgetMicros, ...lead }: Lead) => ({
  ...lead, budget: budgetMicros === null ? null : budgetMicros / MICROS,
});

@Controller('api')
export class LeadsController {
  constructor(
    @Inject(TWENTY) private readonly twenty: Twenty,
    @Inject(Db) private readonly db: Db,
    @Inject(NotifyService) private readonly notify: NotifyService,
  ) {}

  // Agents get only the leads they own, enforced here rather than by Twenty's
  // paid row-level rules.
  @Get('leads')
  async list(@Me() me: Member) {
    return (await this.twenty.listOpenLeads(me.role === 'MANAGER' ? null : me.id)).map(leadView);
  }

  // The people a manager can give a lead to.
  @Get('members')
  members(@Me() me: Member) {
    if (me.role !== 'MANAGER') throw errors.forbidden();
    return this.twenty.listMembers();
  }

  // A buyer has one open lead at a time, so two agents never chase the same one.
  @Post('leads')
  async create(@Me() me: Member, @Body() body: unknown) {
    const lead = parse(newLead, body);
    await this.checkProject(lead.projectId);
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
      return leadView((await this.twenty.getLead(id))!);
    });
  }

  @Patch('leads/:id')
  async update(@Me() me: Member, @Param('id') rawId: string, @Body() body: unknown) {
    const { budget, ...rest } = parse(changes, body);
    const lead = await this.leadFor(me, rawId);
    const change: LeadChanges = {
      ...rest, ...(budget !== undefined && { budgetMicros: budget === null ? null : budget * MICROS }),
    };
    if (change.projectId) await this.checkProject(change.projectId);
    const newOwner = change.ownerId && change.ownerId !== lead.owner?.id ? change.ownerId : null;
    if (newOwner) {
      if (me.role !== 'MANAGER') throw errors.forbidden('Only a sales manager can assign leads.');
      if (!(await this.twenty.memberExists(newOwner))) throw errors.notFound('Agent');
      await this.moveVisits(lead.id, newOwner);
    }
    await this.twenty.updateLead(lead.id, change);
    if (newOwner && newOwner !== me.id) {
      void this.notify.toMember(newOwner, {
        title: 'New lead for you', body: lead.person?.name || lead.name, tab: 'leads',
      });
    }
    return leadView((await this.twenty.getLead(lead.id))!);
  }

  @Get('leads/:id/notes')
  async notes(@Me() me: Member, @Param('id') rawId: string) {
    return this.twenty.listNotes((await this.leadFor(me, rawId)).id);
  }

  @Post('leads/:id/notes')
  async addNote(@Me() me: Member, @Param('id') rawId: string, @Body() body: unknown) {
    const { id, kind, text, nextFollowUpAt } = parse(newNote, body);
    const lead = await this.leadFor(me, rawId);
    await this.twenty.saveNote(lead.id, {
      // Repeating the request updates the same note, and nobody can aim at
      // another person's note by sending its id.
      id: idFrom(`${me.id}:${lead.id}:${id}`), title: `${KINDS[kind]} – ${me.name}`, text,
    });
    const change: LeadChanges = {
      ...(kind !== 'NOTE' && { lastContactedAt: new Date().toISOString() }),
      ...(kind !== 'NOTE' && lead.stage === 'NEW_LEAD' && { stage: 'CONTACTED' as const }),
      ...(nextFollowUpAt !== undefined && { nextFollowUpAt }),
    };
    if (Object.keys(change).length) await this.twenty.updateLead(lead.id, change);
    return this.twenty.listNotes(lead.id);
  }

  private async leadFor(me: Member, rawId: string): Promise<Lead> {
    const lead = await this.twenty.getLead(parse(z.uuid(), rawId));
    if (!lead || (me.role !== 'MANAGER' && lead.owner?.id !== me.id)) throw errors.notFound('Lead');
    return lead;
  }

  private async checkProject(id: string | null) {
    if (id && !(await this.twenty.listProjects()).some((p) => p.id === id)) throw errors.notFound('Project');
  }

  // The new agent also takes over visits that are still to come.
  private async moveVisits(leadId: string, agentId: string) {
    const visits = await this.twenty.listVisits(null, new Date());
    for (const v of visits) {
      if (v.lead?.id === leadId && v.status === 'SCHEDULED') await this.twenty.updateVisit(v.id, { agentId });
    }
  }
}
