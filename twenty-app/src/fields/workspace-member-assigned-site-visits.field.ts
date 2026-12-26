import { defineField, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { SITE_VISIT, WORKSPACE_MEMBER_FIELDS } from 'src/constants/ids';
import { oneToMany } from 'src/utils/fields';

export default defineField(
  oneToMany({
    universalIdentifier: WORKSPACE_MEMBER_FIELDS.assignedSiteVisits,
    objectUniversalIdentifier:
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.workspaceMember.universalIdentifier,
    name: 'assignedSiteVisits',
    label: 'Assigned site visits',
    icon: 'IconMapPin',
    targetObjectUniversalIdentifier: SITE_VISIT.object,
    targetFieldUniversalIdentifier: SITE_VISIT.fields.assignedAgent,
  }),
);
