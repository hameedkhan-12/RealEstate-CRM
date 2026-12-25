import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.nextFollowUpAt,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.DATE_TIME,
  name: 'nextFollowUpAt',
  label: 'Next follow-up',
  icon: 'IconCalendarDue',
});
