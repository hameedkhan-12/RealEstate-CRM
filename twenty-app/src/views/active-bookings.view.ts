import { defineView, ViewFilterOperand, ViewType } from 'twenty-sdk/define';

import { BOOKING, VIEWS } from 'src/constants/ids';
import { customNameField, viewFields } from 'src/utils/views';

const V = VIEWS.activeBookings;
const F = BOOKING.fields;

export default defineView({
  universalIdentifier: V.view,
  name: 'Active bookings',
  objectUniversalIdentifier: BOOKING.object,
  type: ViewType.TABLE,
  icon: 'IconFileCheck',
  position: 0,
  fields: viewFields(V.fields, [
    ['name', customNameField(BOOKING.object), 160],
    ['unit', F.unit],
    ['person', F.person],
    ['opportunity', F.opportunity],
    ['status', F.status, 150],
    ['bookingDate', F.bookingDate],
    ['tokenAmount', F.tokenAmount],
    ['totalPrice', F.totalPrice],
  ]),
  filters: [
    {
      universalIdentifier: V.filters.statusNotCancelled,
      fieldMetadataUniversalIdentifier: F.status,
      operand: ViewFilterOperand.IS_NOT,
      value: ['CANCELLED'],
    },
  ],
});
