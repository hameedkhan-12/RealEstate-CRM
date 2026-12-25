import {
  defineView,
  ViewFilterGroupLogicalOperator,
  ViewFilterOperand,
  ViewSortDirection,
  ViewType,
} from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS as O, VIEWS } from 'src/constants/ids';
import { OPPORTUNITY_OBJECT, STD, viewFields } from 'src/utils/views';

const V = VIEWS.followUpsDue;

// stage NOT IN (BOOKED, LOST) AND (nextFollowUpAt in the past OR today)
export default defineView({
  universalIdentifier: V.view,
  name: 'Follow-ups due',
  objectUniversalIdentifier: OPPORTUNITY_OBJECT,
  type: ViewType.TABLE,
  icon: 'IconCalendarDue',
  position: 1,
  fields: viewFields(V.fields, [
    ['name', STD.opportunity.fields.name.universalIdentifier, 200],
    ['pipelineStage', O.pipelineStage],
    ['nextFollowUpAt', O.nextFollowUpAt],
    ['temperature', O.temperature, 120],
    ['budget', O.budget],
    ['interestedProject', O.interestedProject],
    ['leadSource', O.leadSource],
    ['lastContactedAt', O.lastContactedAt],
  ]),
  filterGroups: [
    {
      universalIdentifier: V.filterGroups.root,
      logicalOperator: ViewFilterGroupLogicalOperator.AND,
    },
    {
      universalIdentifier: V.filterGroups.dueDate,
      logicalOperator: ViewFilterGroupLogicalOperator.OR,
      parentViewFilterGroupUniversalIdentifier: V.filterGroups.root,
      positionInViewFilterGroup: 1,
    },
  ],
  filters: [
    {
      universalIdentifier: V.filters.stageNotClosed,
      fieldMetadataUniversalIdentifier: O.pipelineStage,
      operand: ViewFilterOperand.IS_NOT,
      value: ['BOOKED', 'LOST'],
      viewFilterGroupUniversalIdentifier: V.filterGroups.root,
      positionInViewFilterGroup: 0,
    },
    {
      universalIdentifier: V.filters.nextFollowUpInPast,
      fieldMetadataUniversalIdentifier: O.nextFollowUpAt,
      operand: ViewFilterOperand.IS_IN_PAST,
      value: '',
      viewFilterGroupUniversalIdentifier: V.filterGroups.dueDate,
      positionInViewFilterGroup: 0,
    },
    {
      universalIdentifier: V.filters.nextFollowUpToday,
      fieldMetadataUniversalIdentifier: O.nextFollowUpAt,
      operand: ViewFilterOperand.IS_TODAY,
      value: '',
      viewFilterGroupUniversalIdentifier: V.filterGroups.dueDate,
      positionInViewFilterGroup: 1,
    },
  ],
  sorts: [
    {
      universalIdentifier: V.sorts.nextFollowUpAt,
      fieldMetadataUniversalIdentifier: O.nextFollowUpAt,
      direction: ViewSortDirection.ASC,
    },
  ],
});
