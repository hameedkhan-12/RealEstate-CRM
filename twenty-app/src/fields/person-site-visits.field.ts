import { defineField, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { PERSON_FIELDS, SITE_VISIT } from 'src/constants/ids';
import { oneToMany } from 'src/utils/fields';

export default defineField(
  oneToMany({
    universalIdentifier: PERSON_FIELDS.siteVisits,
    objectUniversalIdentifier:
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
    name: 'siteVisits',
    label: 'Site visits',
    icon: 'IconMapPin',
    targetObjectUniversalIdentifier: SITE_VISIT.object,
    targetFieldUniversalIdentifier: SITE_VISIT.fields.person,
  }),
);
