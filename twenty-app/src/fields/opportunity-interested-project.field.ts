import { defineField, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS, PROJECT } from 'src/constants/ids';
import { manyToOne } from 'src/utils/fields';

export default defineField(
  manyToOne({
    universalIdentifier: OPPORTUNITY_FIELDS.interestedProject,
    objectUniversalIdentifier:
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
    name: 'interestedProject',
    label: 'Interested project',
    icon: 'IconBuilding',
    targetObjectUniversalIdentifier: PROJECT.object,
    targetFieldUniversalIdentifier: PROJECT.fields.interestedOpportunities,
  }),
);
