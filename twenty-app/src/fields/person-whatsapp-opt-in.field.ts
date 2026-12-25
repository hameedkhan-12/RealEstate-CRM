import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { PERSON_FIELDS } from 'src/constants/ids';

export default defineField({
  universalIdentifier: PERSON_FIELDS.whatsappOptIn,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.BOOLEAN,
  name: 'whatsappOptIn',
  label: 'WhatsApp opt-in',
  description: 'Consent to receive WhatsApp messages.',
  icon: 'IconBrandWhatsapp',
  defaultValue: false,
  isNullable: false,
});
