import {
  defineRole,
  RowLevelPermissionPredicateOperand,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { ROLES, SITE_VISIT } from 'src/constants/ids';
import {
  grant,
  INVENTORY_OBJECTS,
  MEMBER_ROLE_BASE,
  OBJ,
  READ_ONLY_BASELINE,
  SALES_OBJECTS,
} from 'src/utils/roles';

const STD = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS;
const R = ROLES.salesAgent;
const CURRENT_MEMBER_ID = STD.workspaceMember.fields.id.universalIdentifier;

// Row-level visibility: an agent sees and edits only opportunities they own
// (Opportunity.owner) and site visits assigned to them.
//
// Twenty enforces row-level rules only with a valid Enterprise plan AND the
// RLS billing entitlement (Organization plan or above). See README "Roles".
// When true, the all-records read/update grants on those two objects are
// turned off so the rules can take effect (an all-records grant wins over
// row rules). Set to false to give agents open visibility instead.
export const RESTRICT_AGENTS_TO_OWN_RECORDS = true;

const ownRecordsOnly = (
  objectUniversalIdentifier: string,
  ruleUniversalIdentifier: string,
  predicateUniversalIdentifier: string,
  memberFieldUniversalIdentifier: string,
) => ({
  ...grant(objectUniversalIdentifier, { read: false, create: true, update: false }),
  rowLevelRecordsPermissions: [
    {
      universalIdentifier: ruleUniversalIdentifier,
      canReadRecords: true,
      canUpdateRecords: true,
      predicates: [
        {
          universalIdentifier: predicateUniversalIdentifier,
          fieldUniversalIdentifier: memberFieldUniversalIdentifier,
          operand: RowLevelPermissionPredicateOperand.IS,
          workspaceMemberFieldUniversalIdentifier: CURRENT_MEMBER_ID,
        },
      ],
    },
  ],
});

const salesObjectGrants = SALES_OBJECTS.map((objectUniversalIdentifier) => {
  if (RESTRICT_AGENTS_TO_OWN_RECORDS && objectUniversalIdentifier === OBJ.opportunity) {
    return ownRecordsOnly(
      OBJ.opportunity,
      R.opportunityRowRule,
      R.opportunityRowPredicate,
      STD.opportunity.fields.owner.universalIdentifier,
    );
  }
  if (RESTRICT_AGENTS_TO_OWN_RECORDS && objectUniversalIdentifier === OBJ.siteVisit) {
    return ownRecordsOnly(
      OBJ.siteVisit,
      R.siteVisitRowRule,
      R.siteVisitRowPredicate,
      SITE_VISIT.fields.assignedAgent,
    );
  }
  return grant(objectUniversalIdentifier, { create: true, update: true });
});

export default defineRole({
  universalIdentifier: R.role,
  label: 'Sales Agent',
  description:
    'Works leads: read and edit people, opportunities, site visits, tasks and notes. Read-only inventory and bookings (book in the sales app). No deletes, no settings.',
  icon: 'IconUserDollar',
  ...MEMBER_ROLE_BASE,
  recordsPermissions: {
    ...READ_ONLY_BASELINE,
    objects: [
      ...salesObjectGrants,
      ...INVENTORY_OBJECTS.map((o) => grant(o, { read: true })),
    ],
  },
});
