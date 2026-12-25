import {
  defineObject,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { BOOKING_STATUS } from 'src/constants/options';
import { BOOKING, OPPORTUNITY_FIELDS, PERSON_FIELDS, UNIT } from 'src/constants/ids';
import { inline, manyToOne, PKR_DEFAULT, quoted, selectOptions } from 'src/utils/fields';

const F = BOOKING.fields;
const STD = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS;

export default defineObject({
  universalIdentifier: BOOKING.object,
  nameSingular: 'booking',
  namePlural: 'bookings',
  labelSingular: 'Booking',
  labelPlural: 'Bookings',
  description: 'A unit booked by a buyer, from token payment to confirmed agreement.',
  icon: 'IconFileCheck',
  fields: [
    { universalIdentifier: F.bookingDate, type: FieldType.DATE, name: 'bookingDate', label: 'Booking date', icon: 'IconCalendar' },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      defaultValue: quoted('TOKEN_RECEIVED'),
      options: selectOptions(BOOKING_STATUS),
    },
    {
      universalIdentifier: F.tokenAmount,
      type: FieldType.CURRENCY,
      name: 'tokenAmount',
      label: 'Token amount',
      icon: 'IconCash',
      defaultValue: PKR_DEFAULT,
    },
    {
      universalIdentifier: F.totalPrice,
      type: FieldType.CURRENCY,
      name: 'totalPrice',
      label: 'Total price',
      icon: 'IconCurrency',
      defaultValue: PKR_DEFAULT,
    },
    inline(
      manyToOne({
        universalIdentifier: F.unit,
        objectUniversalIdentifier: BOOKING.object,
        name: 'unit',
        label: 'Unit',
        icon: 'IconHome',
        targetObjectUniversalIdentifier: UNIT.object,
        targetFieldUniversalIdentifier: UNIT.fields.bookings,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.opportunity,
        objectUniversalIdentifier: BOOKING.object,
        name: 'opportunity',
        label: 'Opportunity',
        icon: 'IconTargetArrow',
        targetObjectUniversalIdentifier: STD.opportunity.universalIdentifier,
        targetFieldUniversalIdentifier: OPPORTUNITY_FIELDS.bookings,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.person,
        objectUniversalIdentifier: BOOKING.object,
        name: 'person',
        label: 'Buyer',
        icon: 'IconUser',
        targetObjectUniversalIdentifier: STD.person.universalIdentifier,
        targetFieldUniversalIdentifier: PERSON_FIELDS.bookings,
      }),
    ),
  ],
});
