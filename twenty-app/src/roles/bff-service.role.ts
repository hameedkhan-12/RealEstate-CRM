import { defineRole } from 'twenty-sdk/define';

import { ROLES } from 'src/constants/ids';
import { grant, MEMBER_ROLE_BASE, OBJ, READ_ONLY_BASELINE } from 'src/utils/roles';

// For the sales app's API key only (see bff/README.md). The BFF checks what
// each person may do; this role caps what the key itself can ever do.
export default defineRole({
  universalIdentifier: ROLES.bffService.role,
  label: 'BFF Service',
  description:
    'For the sales app API key. Reads all records; writes bookings, unit status, leads, buyers, site visits and notes. No deletes, no settings.',
  icon: 'IconApi',
  ...MEMBER_ROLE_BASE,
  canBeAssignedToUsers: false,
  canBeAssignedToApiKeys: true,
  recordsPermissions: {
    ...READ_ONLY_BASELINE,
    objects: [
      grant(OBJ.booking, { create: true, update: true }),
      grant(OBJ.person, { create: true, update: true }),
      grant(OBJ.opportunity, { create: true, update: true }),
      grant(OBJ.unit, { update: true }),
      grant(OBJ.siteVisit, { create: true, update: true }),
      grant(OBJ.note, { create: true, update: true }),
      grant(OBJ.noteTarget, { create: true, update: true }),
    ],
  },
});
