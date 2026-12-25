import { defineView, ViewCalendarLayout, ViewType } from 'twenty-sdk/define';

import { SITE_VISIT, VIEWS } from 'src/constants/ids';
import { customNameField, viewFields } from 'src/utils/views';

const V = VIEWS.visitCalendar;
const F = SITE_VISIT.fields;

export default defineView({
  universalIdentifier: V.view,
  name: 'Visit calendar',
  objectUniversalIdentifier: SITE_VISIT.object,
  type: ViewType.CALENDAR,
  icon: 'IconCalendar',
  position: 1,
  calendarLayout: ViewCalendarLayout.WEEK,
  calendarFieldMetadataUniversalIdentifier: F.scheduledAt,
  fields: viewFields(V.fields, [
    ['name', customNameField(SITE_VISIT.object), 180],
    ['scheduledAt', F.scheduledAt],
    ['person', F.person],
    ['project', F.project],
    ['status', F.status],
  ]),
});
