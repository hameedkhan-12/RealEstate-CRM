import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';

// Not unique yet: decide on a unique index when the Meta import is built
// (empty-string defaults would collide).
export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.metaLeadId,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.TEXT,
  name: 'metaLeadId',
  label: 'Meta lead ID',
  description: 'Meta Lead Ads lead ID; used later for dedupe and idempotent imports. Not shown in views.',
  icon: 'IconBrandMeta',
});
