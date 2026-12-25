import { defineField, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { BOOKING, OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { oneToMany } from 'src/utils/fields';

export default defineField(
  oneToMany({
    universalIdentifier: OPPORTUNITY_FIELDS.bookings,
    objectUniversalIdentifier:
      STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
    name: 'bookings',
    label: 'Bookings',
    icon: 'IconFileCheck',
    targetObjectUniversalIdentifier: BOOKING.object,
    targetFieldUniversalIdentifier: BOOKING.fields.opportunity,
  }),
);
