import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { PKR_DEFAULT } from 'src/utils/fields';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.budget,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.CURRENCY,
  name: 'budget',
  label: 'Budget',
  icon: 'IconCash',
  defaultValue: PKR_DEFAULT,
});
