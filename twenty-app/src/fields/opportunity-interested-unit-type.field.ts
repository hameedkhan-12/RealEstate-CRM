import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { UNIT_TYPE } from 'src/constants/options';
import { selectOptions } from 'src/utils/fields';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.interestedUnitType,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.MULTI_SELECT,
  name: 'interestedUnitType',
  label: 'Interested unit type',
  icon: 'IconCategory',
  options: selectOptions(UNIT_TYPE),
});
