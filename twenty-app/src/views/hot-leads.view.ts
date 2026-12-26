import { defineView, ViewFilterOperand, ViewSortDirection, ViewType } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS as O, VIEWS } from 'src/constants/ids';
import { OPPORTUNITY_OBJECT, STD, viewFields } from 'src/utils/views';

const V = VIEWS.hotLeads;

export default defineView({
  universalIdentifier: V.view,
  name: 'Hot leads',
  objectUniversalIdentifier: OPPORTUNITY_OBJECT,
  type: ViewType.TABLE,
  icon: 'IconFlame',
  position: 2,
  fields: viewFields(V.fields, [
    ['name', STD.opportunity.fields.name.universalIdentifier, 200],
    ['temperature', O.temperature, 120],
    ['pipelineStage', O.pipelineStage],
    ['nextFollowUpAt', O.nextFollowUpAt],
    ['budget', O.budget],
    ['interestedProject', O.interestedProject],
    ['leadSource', O.leadSource],
  ]),
  filters: [
    {
      universalIdentifier: V.filters.temperatureHot,
      fieldMetadataUniversalIdentifier: O.temperature,
      operand: ViewFilterOperand.IS,
      value: ['HOT'],
    },
    {
      universalIdentifier: V.filters.stageNotLost,
      fieldMetadataUniversalIdentifier: O.pipelineStage,
      operand: ViewFilterOperand.IS_NOT,
      value: ['LOST'],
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
