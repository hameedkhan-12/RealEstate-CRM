import { defineRole } from 'twenty-sdk/define';

import { ROLES } from 'src/constants/ids';
import { grant, INVENTORY_OBJECTS, MEMBER_ROLE_BASE, READ_ONLY_BASELINE } from 'src/utils/roles';

export default defineRole({
  universalIdentifier: ROLES.inventoryManager.role,
  label: 'Inventory Manager',
  description:
    'Maintains projects, towers and units (create, edit, soft-delete). Read-only everywhere else. No settings.',
  icon: 'IconBuildingWarehouse',
  ...MEMBER_ROLE_BASE,
  recordsPermissions: {
    ...READ_ONLY_BASELINE,
    objects: INVENTORY_OBJECTS.map((o) =>
      grant(o, { create: true, update: true, softDelete: true }),
    ),
  },
});
