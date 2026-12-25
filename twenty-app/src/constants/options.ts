import type { OptionSpec } from 'src/utils/fields';

// Select option values are stored in the database. Labels and colors can be
// changed later; values must never be renamed once records use them.

export const PROJECT_STATUS = [
  ['PRE_LAUNCH', 'Pre-launch', 'gray'],
  ['ACTIVE', 'Active', 'green'],
  ['SOLD_OUT', 'Sold out', 'orange'],
  ['COMPLETED', 'Completed', 'blue'],
] as const satisfies readonly OptionSpec[];

export const TOWER_STATUS = [
  ['PLANNED', 'Planned', 'gray'],
  ['UNDER_CONSTRUCTION', 'Under construction', 'yellow'],
  ['READY', 'Ready', 'green'],
] as const satisfies readonly OptionSpec[];

export const UNIT_TYPE = [
  ['APARTMENT', 'Apartment', 'blue'],
  ['SHOP', 'Shop', 'orange'],
  ['OFFICE', 'Office', 'purple'],
  ['VILLA', 'Villa', 'green'],
  ['PLOT', 'Plot', 'yellow'],
] as const satisfies readonly OptionSpec[];

export const UNIT_STATUS = [
  ['AVAILABLE', 'Available', 'green'],
  ['HELD', 'Held', 'yellow'],
  ['BOOKED', 'Booked', 'orange'],
  ['SOLD', 'Sold', 'red'],
  ['BLOCKED', 'Blocked', 'gray'],
] as const satisfies readonly OptionSpec[];

export const FACING = [
  ['NORTH', 'North'],
  ['SOUTH', 'South'],
  ['EAST', 'East'],
  ['WEST', 'West'],
] as const satisfies readonly OptionSpec[];

export const SITE_VISIT_STATUS = [
  ['SCHEDULED', 'Scheduled', 'blue'],
  ['COMPLETED', 'Completed', 'green'],
  ['NO_SHOW', 'No show', 'red'],
  ['CANCELLED', 'Cancelled', 'gray'],
  ['RESCHEDULED', 'Rescheduled', 'yellow'],
] as const satisfies readonly OptionSpec[];

export const SITE_VISIT_OUTCOME = [
  ['INTERESTED', 'Interested', 'green'],
  ['NEEDS_FOLLOW_UP', 'Needs follow-up', 'yellow'],
  ['NOT_INTERESTED', 'Not interested', 'red'],
  ['READY_TO_BOOK', 'Ready to book', 'purple'],
] as const satisfies readonly OptionSpec[];

export const BOOKING_STATUS = [
  ['TOKEN_RECEIVED', 'Token received', 'yellow'],
  ['AGREEMENT_PENDING', 'Agreement pending', 'orange'],
  ['CONFIRMED', 'Confirmed', 'green'],
  ['CANCELLED', 'Cancelled', 'gray'],
] as const satisfies readonly OptionSpec[];

// Opportunity pipeline. Order = kanban column order.
export const PIPELINE_STAGE = [
  ['NEW_LEAD', 'New lead', 'gray'],
  ['CONTACTED', 'Contacted', 'blue'],
  ['QUALIFIED', 'Qualified', 'purple'],
  ['SITE_VISIT_SCHEDULED', 'Site visit scheduled', 'yellow'],
  ['SITE_VISIT_DONE', 'Site visit done', 'orange'],
  ['NEGOTIATION', 'Negotiation', 'pink'],
  ['BOOKED', 'Booked', 'green'],
  ['LOST', 'Lost', 'red'],
] as const satisfies readonly OptionSpec[];

export const LEAD_SOURCE = [
  ['META_ADS', 'Meta ads', 'blue'],
  ['INSTAGRAM', 'Instagram', 'pink'],
  ['WEBSITE', 'Website', 'sky'],
  ['PORTAL', 'Property portal', 'purple'],
  ['WHATSAPP', 'WhatsApp', 'green'],
  ['WALK_IN', 'Walk-in', 'orange'],
  ['REFERRAL', 'Referral', 'turquoise'],
  ['DEALER', 'Dealer', 'yellow'],
  ['OTHER', 'Other', 'gray'],
] as const satisfies readonly OptionSpec[];

export const TEMPERATURE = [
  ['HOT', 'Hot', 'red'],
  ['WARM', 'Warm', 'orange'],
  ['COLD', 'Cold', 'blue'],
] as const satisfies readonly OptionSpec[];

export const LOST_REASON = [
  ['BUDGET', 'Budget'],
  ['LOCATION', 'Location'],
  ['BOUGHT_ELSEWHERE', 'Bought elsewhere'],
  ['NOT_RESPONDING', 'Not responding'],
  ['NOT_INTERESTED', 'Not interested'],
  ['INVALID_NUMBER', 'Invalid number'],
  ['OTHER', 'Other'],
] as const satisfies readonly OptionSpec[];
