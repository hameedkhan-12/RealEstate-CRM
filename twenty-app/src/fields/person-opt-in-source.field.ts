import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { PERSON_FIELDS } from 'src/constants/ids';

export default defineField({
  universalIdentifier: PERSON_FIELDS.optInSource,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'optInSource',
  label: 'Opt-in source',
  description: 'Where and how WhatsApp consent was captured.',
  icon: 'IconFileCertificate',
});
