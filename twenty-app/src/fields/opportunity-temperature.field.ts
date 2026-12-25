import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { TEMPERATURE } from 'src/constants/options';
import { selectOptions } from 'src/utils/fields';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.temperature,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.SELECT,
  name: 'temperature',
  label: 'Temperature',
  icon: 'IconFlame',
  options: selectOptions(TEMPERATURE),
});
