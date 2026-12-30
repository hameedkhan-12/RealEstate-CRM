// Checks the Twenty API key before the app is used. Changes nothing: the write
// checks aim at a record id that does not exist.
//   docker compose --profile app run --rm bff node dist/check.js
import { randomUUID } from 'node:crypto';

import { TwentyClient, TwentyError } from './twenty/twenty.client.js';

const { TWENTY_URL, TWENTY_API_KEY } = process.env;
if (!TWENTY_URL || !TWENTY_API_KEY) {
  console.error('FAIL  TWENTY_API_KEY is empty. Add it to infra/local/.env.');
  process.exit(1);
}
const twenty = new TwentyClient({ TWENTY_URL, TWENTY_API_KEY });

let failed = false;
const check = async (name: string, run: () => Promise<unknown>, help: string) => {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (error) {
    failed = true;
    console.log(`FAIL  ${name}: ${(error as Error).message}\n      ${help}`);
  }
};

const deploy = 'Apply twenty-app from this version, then try again.';
await check('Twenty answers and accepts the key', () => twenty.memberExists(randomUUID()),
  'Is Twenty running? Is the key copied completely and not expired?');
if (failed) process.exit(1);

await check('read units', () => twenty.listUnits(), deploy);
await check('read projects', () => twenty.listProjects(), deploy);
await check('read leads', () => twenty.listOpenLeads(null), deploy);
await check('read notes', () => twenty.listNotes(randomUUID()), deploy);
await check('read team members', () => twenty.listMembers(), deploy);
await check('read site visits', () => twenty.listVisits(null, new Date()), deploy);
const FIELDS = [
  ['units', 'Unit', ['status', 'holdExpiresAt', 'price', 'unitType', 'projectId', 'towerId']],
  ['bookings', 'Booking', ['status', 'bookingDate', 'tokenAmount', 'totalPrice', 'unitId', 'opportunityId', 'personId']],
  ['opportunities', 'Opportunity', [
    'pipelineStage', 'temperature', 'nextFollowUpAt', 'lostReason', 'leadSource', 'budget', 'interestedUnitType',
    'lastContactedAt', 'interestedProjectId', 'ownerId',
  ]],
  ['siteVisits', 'SiteVisit', ['scheduledAt', 'status', 'outcome', 'opportunityId', 'personId', 'projectId', 'assignedAgentId']],
] as const;
for (const [plural, type, fields] of FIELDS) {
  await check(`fields of ${type}`, async () => {
    const found = await Promise.all(fields.map((f) => twenty.hasField(plural, type, f)));
    const missing = fields.filter((_, i) => !found[i]);
    if (missing.length) throw new Error(`missing ${missing.join(', ')}`);
  }, deploy);
}
for (const type of ['Unit', 'Booking', 'Person', 'Opportunity', 'SiteVisit', 'Note', 'NoteTarget']) {
  await check(`write ${type}`, async () => {
    if (!(await twenty.mayUpdate(type))) throw new TwentyError('refused', 'not allowed');
  }, `Give the key the "BFF Service" role. ${deploy}`);
}
await check('key is limited to what the app needs', async () => {
  if (await twenty.mayUpdate('Company')) throw new Error('this key can also change companies');
}, 'It works, but is too powerful. Create a key with the "BFF Service" role instead.');

process.exit(failed ? 1 : 0);
