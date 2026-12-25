import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { LOST_REASON } from 'src/constants/options';
import { selectOptions } from 'src/utils/fields';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.lostReason,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.SELECT,
  name: 'lostReason',
  label: 'Lost reason',
  icon: 'IconThumbDown',
  options: selectOptions(LOST_REASON),
});
