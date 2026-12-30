// Made-up test data for `npm run demo`. Dates are relative to today, so visits
// and follow-ups always look current. Names and phone numbers are invented:
// don't call the numbers.
import { randomUUID } from 'node:crypto';

import { errors } from '../src/errors.js';
import type { PaymentsService } from '../src/payments/payments.service.js';
import { MICROS } from '../src/reservations/reservation.js';
import type { ReservationsService } from '../src/reservations/reservations.service.js';
import { today } from '../src/time.js';
import type { Lead, Member, TwentyUnit, UnitStatus, Visit } from '../src/twenty/types.js';
import { FakeTwenty } from '../test/support.js';

export const PASSWORD = 'demo1234';

const HOUR = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
// At a whole hour, that many days from today.
const onDay = (days: number, hour: number) => {
  const at = new Date();
  at.setDate(at.getDate() + days);
  at.setHours(hour, 0, 0, 0);
  return at.toISOString();
};
const byTime = (a: string | null, b: string | null) => (a ?? '9999').localeCompare(b ?? '9999');

// The tests' stand-in for Twenty, with the demo password and Twenty's sorting.
export class DemoTwenty extends FakeTwenty {
  override async login(email: string, password: string) {
    const member = this.members.get(email.trim().toLowerCase());
    if (!member || password !== PASSWORD) throw errors.wrongLogin();
    return member;
  }
  override async listOpenLeads(ownerId: string | null) {
    return (await super.listOpenLeads(ownerId))
      .filter((l) => l.stage !== 'BOOKED' && l.stage !== 'LOST')
      .sort((a, b) => byTime(a.nextFollowUpAt, b.nextFollowUpAt));
  }
  override async listVisits(agentId: string | null, since: Date) {
    return (await super.listVisits(agentId, since)).sort((a, b) => byTime(a.scheduledAt, b.scheduledAt));
  }
}

export const fill = (twenty: DemoTwenty) => {
  const member = (email: string, name: string, role: Member['role']) => {
    const m = { id: randomUUID(), name, role };
    twenty.members.set(email, m);
    return m;
  };
  const ali = member('ali@demo.test', 'Ali Raza', 'AGENT');
  const sara = member('sara@demo.test', 'Sara Khan', 'AGENT');
  const manager = member('manager@demo.test', 'Imran Malik', 'MANAGER');

  const project = (name: string) => {
    const p = { id: randomUUID(), name };
    twenty.projects.set(p.id, p);
    return p;
  };
  const heights = project('Demo Heights');
  const mall = project('Demo Mall');
  const valley = project('Demo Valley');

  const units: Record<string, string> = {};
  const unit = (
    name: string, at: TwentyUnit['project'], tower: TwentyUnit['tower'], unitType: string,
    floor: number | null, bedrooms: number | null, areaSqft: number, facing: string, millions: number,
    status: UnitStatus = 'AVAILABLE',
  ) => {
    const id = randomUUID();
    units[name] = id;
    twenty.units.set(id, {
      id, name, status, unitType, floor, bedrooms, areaSqft, facing,
      priceMicros: Math.round(millions * 1e6) * 1e6, currency: 'PKR', project: at, tower,
    });
  };
  for (const [letter, base] of [['A', 14.5], ['B', 16]] as const) {
    const tower = { id: randomUUID(), name: `Tower ${letter}` };
    for (let floor = 1; floor <= 4; floor++) {
      for (let n = 1; n <= 3; n++) {
        const name = `${letter}-${floor}0${n}`;
        const status = ({ 'A-101': 'SOLD', 'A-102': 'SOLD', 'B-101': 'SOLD', 'B-403': 'BLOCKED' } as const)[name];
        unit(name, heights, tower, 'APARTMENT', floor, n, 450 + n * 350,
          ['NORTH', 'EAST', 'WEST'][n - 1]!, base + (n - 1) * 9.5 + floor * 0.5, status);
      }
    }
  }
  for (let n = 1; n <= 5; n++) {
    unit(`Shop G-0${n}`, mall, null, 'SHOP', 0, null, 180 + n * 40, 'SOUTH', 18 + n * 2.5, n === 1 ? 'SOLD' : undefined);
  }
  for (let n = 1; n <= 3; n++) unit(`Office 50${n}`, mall, null, 'OFFICE', 5, null, 600 + n * 150, 'EAST', 21 + n * 3);
  for (let n = 1; n <= 5; n++) unit(`Plot ${10 + n}`, valley, null, 'PLOT', null, null, 1125, 'NORTH', 6 + n * 0.35);
  for (let n = 1; n <= 2; n++) unit(`Villa ${n}`, valley, null, 'VILLA', null, 4, 2700, 'WEST', 48 + n * 4);

  let phones = 0;
  const lead = (
    name: string, owner: Member, stage: Lead['stage'], temperature: string | null, followUp: string | null = null,
    more: { source?: string; budget?: number; unitTypes?: string[]; project?: Lead['project']; log?: [string, string][] } = {},
  ) => {
    const person = { id: randomUUID(), name, phone: `+9230000000${String(++phones).padStart(2, '0')}` };
    twenty.people.set(person.id, { name, phone: person.phone });
    const l: Lead = {
      id: randomUUID(), name, stage, temperature, nextFollowUpAt: followUp, lostReason: null,
      source: more.source ?? 'WALK_IN', budgetMicros: more.budget ? more.budget * MICROS : null,
      unitTypes: more.unitTypes ?? [], project: more.project ?? null,
      lastContactedAt: more.log ? onDay(-1, 12) : null,
      owner: { id: owner.id, name: owner.name }, person,
    };
    twenty.leads.set(l.id, l);
    for (const [i, [kind, text]] of (more.log ?? []).entries()) {
      const id = randomUUID();
      const createdAt = onDay(i - more.log!.length, 12);
      twenty.notes.set(id, { id, title: `${kind} – ${owner.name}`, text, createdAt, leadId: l.id });
    }
    return l;
  };
  const visit = (
    l: Lead, at: string, where: Visit['project'], status: Visit['status'] = 'SCHEDULED',
    outcome: Visit['outcome'] = null, notes = '',
  ) => {
    const id = randomUUID();
    twenty.visits.set(id, {
      id, scheduledAt: at, status, outcome, notes, lead: { id: l.id, name: l.name }, person: l.person,
      project: where, agent: l.owner,
    });
  };

  // Ali
  lead('Bilal Ahmed', ali, 'NEW_LEAD', 'HOT', inHours(2), { source: 'META_ADS', budget: 20_000_000 });
  lead('Hina Tariq', ali, 'CONTACTED', 'WARM', onDay(-1, 11), { // overdue
    source: 'WHATSAPP', unitTypes: ['APARTMENT'], log: [['WhatsApp', 'Sent the Demo Heights brochure.']],
  });
  lead('محمد عثمان', ali, 'QUALIFIED', 'HOT', onDay(1, 10), {
    source: 'REFERRAL', budget: 45_000_000, unitTypes: ['VILLA'], project: valley,
    log: [['Call', 'بڑا گھر چاہیے، بجٹ ساڑھے چار کروڑ۔']],
  });
  const usman = lead('Usman Sheikh', ali, 'SITE_VISIT_SCHEDULED', 'HOT', onDay(1, 16));
  const ayesha = lead('Ayesha Noor', ali, 'SITE_VISIT_SCHEDULED', 'WARM');
  const kamran = lead('Kamran Iqbal', ali, 'NEGOTIATION', 'HOT', onDay(2, 12), {
    source: 'PORTAL', budget: 26_000_000, unitTypes: ['APARTMENT'], project: heights,
    log: [['Call', 'Looking for 2 bed, higher floor.'], ['Meeting', 'Came to the office with his wife. Asked for 5% off.']],
  });
  lead('Nadia Hussain', ali, 'CONTACTED', 'COLD', onDay(6, 15));
  const farhan = lead('Farhan Siddiqui', ali, 'NEGOTIATION', 'HOT');
  // Sara
  lead('Zainab Akhtar', sara, 'NEW_LEAD', null);
  lead('Omar Farooq', sara, 'QUALIFIED', 'WARM', onDay(-2, 17)); // overdue
  const maria = lead('Maria Yousaf', sara, 'SITE_VISIT_SCHEDULED', 'HOT', onDay(1, 14));
  const tariq = lead('Tariq Mehmood', sara, 'SITE_VISIT_DONE', 'WARM', onDay(1, 13));
  const saima = lead('Saima Rashid', sara, 'BOOKED', 'HOT');

  visit(usman, inHours(3), heights);
  visit(ayesha, onDay(2, 11), valley);
  visit(kamran, onDay(-3, 15), heights, 'COMPLETED', 'READY_TO_BOOK', 'Liked the corner flat. Wants a payment plan.');
  visit(farhan, onDay(-4, 12), mall, 'COMPLETED', 'INTERESTED');
  visit(maria, onDay(1, 16), mall);
  visit(maria, onDay(-1, 16), mall, 'NO_SHOW', null, 'Asked for another day.');
  visit(tariq, onDay(-2, 10), valley, 'COMPLETED', 'NEEDS_FOLLOW_UP', 'Will bring family next time.');

  return { ali, sara, manager, units, farhan, saima, tariq };
};

const day = (offset: number) => today(Date.now() + offset * 24 * HOUR);

// Holds, bookings and payments go through the app's own rules.
export const fillReservations = async (
  service: ReservationsService, payments: PaymentsService, data: ReturnType<typeof fill>,
) => {
  const { ali, sara, manager, units, farhan, saima, tariq } = data;
  const book = async (agent: Member, unitName: string, lead: Lead, totalPrice: number) => {
    const { id } = await service.hold(agent, units[unitName]!);
    await service.book(agent, id, {
      buyerName: lead.person!.name, buyerPhone: lead.person!.phone!, tokenAmount: 500_000, totalPrice, leadId: lead.id,
    });
    return id;
  };
  await service.hold(ali, units['A-203']!);
  await service.hold(sara, units['B-302']!);
  await book(ali, 'Shop G-03', farhan, 25_500_000); // waits for the manager
  const b201 = await book(sara, 'B-201', saima, 17_000_000);
  await service.confirm(manager, b201);
  // Second installment is overdue.
  await payments.setPlan(manager, b201, [
    { label: 'Down payment', dueOn: day(-45), amount: 3_500_000 },
    ...[-10, 80, 170, 260].map((d, i) => ({ label: `Installment ${i + 1}`, dueOn: day(d), amount: 2_500_000 })),
    { label: 'On possession', dueOn: day(400), amount: 3_000_000 },
  ]);
  const pay = (amount: number, when: number, method: string, reference: string) => payments.record(manager, b201, {
    id: randomUUID(), amount, paidOn: day(when), method, reference,
  });
  await pay(3_500_000, -44, 'BANK_TRANSFER', 'TRF-1001');
  await pay(1_000_000, -8, 'CASH', 'Receipt 57');
  // Confirmed, no payment plan yet.
  await service.confirm(manager, await book(sara, 'Plot 12', tariq, 6_700_000));
};
