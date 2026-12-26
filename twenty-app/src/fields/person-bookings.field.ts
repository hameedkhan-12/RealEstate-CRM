import { defineField, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { BOOKING, PERSON_FIELDS } from 'src/constants/ids';
import { oneToMany } from 'src/utils/fields';

export default defineField(
  oneToMany({
    universalIdentifier: PERSON_FIELDS.bookings,
    objectUniversalIdentifier:
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
    name: 'bookings',
    label: 'Bookings',
    icon: 'IconFileCheck',
    targetObjectUniversalIdentifier: BOOKING.object,
    targetFieldUniversalIdentifier: BOOKING.fields.person,
  }),
);
