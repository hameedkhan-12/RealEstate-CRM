import { defineRole } from 'twenty-sdk/define';

import { ROLES } from 'src/constants/ids';
import {
  grant,
  INVENTORY_OBJECTS,
  MEMBER_ROLE_BASE,
  OBJ,
  READ_ONLY_BASELINE,
  SALES_OBJECTS,
} from 'src/utils/roles';

export default defineRole({
  universalIdentifier: ROLES.salesManager.role,
  label: 'Sales Manager',
  description:
    'Runs the team: read, edit and soft-delete all sales and inventory records. Bookings are read-only (confirm and cancel in the sales app). No permanent deletes, no settings.',
  icon: 'IconUserStar',
  ...MEMBER_ROLE_BASE,
  recordsPermissions: {
    ...READ_ONLY_BASELINE,
    objects: [...SALES_OBJECTS, ...INVENTORY_OBJECTS, OBJ.company].map((o) =>
      grant(o, { create: true, update: true, softDelete: true }),
    ),
  },
});
