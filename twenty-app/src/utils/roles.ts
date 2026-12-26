import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { BOOKING, PROJECT, SITE_VISIT, TOWER, UNIT } from 'src/constants/ids';

const STD = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS;

export const OBJ = {
  person: STD.person.universalIdentifier,
  company: STD.company.universalIdentifier,
  opportunity: STD.opportunity.universalIdentifier,
  task: STD.task.universalIdentifier,
  taskTarget: STD.taskTarget.universalIdentifier,
  note: STD.note.universalIdentifier,
  noteTarget: STD.noteTarget.universalIdentifier,
  attachment: STD.attachment.universalIdentifier,
  project: PROJECT.object,
  tower: TOWER.object,
  unit: UNIT.object,
  siteVisit: SITE_VISIT.object,
  booking: BOOKING.object,
} as const;

// Objects people work on day to day. Task/Note targets and attachments are
// included so linking a task or note to a record works.
//
// Bookings are deliberately missing: people only read them in Twenty. They are
// made, confirmed and cancelled in the sales app, whose BFF guarantees that a
// unit is never booked twice.
export const SALES_OBJECTS = [
  OBJ.person,
  OBJ.opportunity,
  OBJ.siteVisit,
  OBJ.task,
  OBJ.taskTarget,
  OBJ.note,
  OBJ.noteTarget,
  OBJ.attachment,
] as const;

export const INVENTORY_OBJECTS = [OBJ.project, OBJ.tower, OBJ.unit] as const;

type Grant = { read?: boolean; create?: boolean; update?: boolean; softDelete?: boolean };

// Per-object grant. Destroy (permanent delete) is never granted.
export const grant = (objectUniversalIdentifier: string, g: Grant) => ({
  objectUniversalIdentifier,
  canReadAllRecords: g.read ?? true,
  canCreateAllRecords: g.create ?? false,
  canUpdateAllRecords: g.update ?? false,
  canSoftDeleteAllRecords: g.softDelete ?? false,
  canDestroyAllRecords: false,
});

// Roles defined by this app are for people: no settings, no AI tools, no
// API keys or agents.
export const MEMBER_ROLE_BASE = {
  canUpdateAllSettings: false,
  canAccessAllTools: false,
  canBeAssignedToUsers: true,
  canBeAssignedToApiKeys: false,
  canBeAssignedToAgents: false,
  permissionFlagUniversalIdentifiers: [] as string[],
};

// Everyone can read every object (People, Companies, workspace members, ...);
// writes are granted per object.
export const READ_ONLY_BASELINE = {
  canReadAllRecords: true,
  canCreateAllRecords: false,
  canUpdateAllRecords: false,
  canSoftDeleteAllRecords: false,
  canDestroyAllRecords: false,
} as const;
