import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.campaign,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.TEXT,
  name: 'campaign',
  label: 'Campaign',
  icon: 'IconSpeakerphone',
});
