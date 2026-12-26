import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { LEAD_SOURCE } from 'src/constants/options';
import { selectOptions } from 'src/utils/fields';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.leadSource,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.SELECT,
  name: 'leadSource',
  label: 'Lead source',
  icon: 'IconSpeakerphone',
  options: selectOptions(LEAD_SOURCE),
});
