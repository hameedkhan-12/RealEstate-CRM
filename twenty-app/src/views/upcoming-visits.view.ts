import { defineView, ViewFilterOperand, ViewSortDirection, ViewType } from 'twenty-sdk/define';

import { SITE_VISIT, VIEWS } from 'src/constants/ids';
import { customNameField, viewFields } from 'src/utils/views';

const V = VIEWS.upcomingVisits;
const F = SITE_VISIT.fields;

export default defineView({
  universalIdentifier: V.view,
  name: 'Upcoming visits',
  objectUniversalIdentifier: SITE_VISIT.object,
  type: ViewType.TABLE,
  icon: 'IconMapPin',
  position: 0,
  fields: viewFields(V.fields, [
    ['name', customNameField(SITE_VISIT.object), 180],
    ['scheduledAt', F.scheduledAt],
    ['person', F.person],
    ['opportunity', F.opportunity],
    ['project', F.project],
    ['status', F.status, 130],
    ['assignedAgent', F.assignedAgent],
  ]),
  filters: [
    {
      universalIdentifier: V.filters.statusScheduled,
      fieldMetadataUniversalIdentifier: F.status,
      operand: ViewFilterOperand.IS,
      value: ['SCHEDULED'],
    },
  ],
  sorts: [
    {
      universalIdentifier: V.sorts.scheduledAt,
      fieldMetadataUniversalIdentifier: F.scheduledAt,
      direction: ViewSortDirection.ASC,
    },
  ],
});
