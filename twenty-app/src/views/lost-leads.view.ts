import { defineView, ViewFilterOperand, ViewType } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS as O, VIEWS } from 'src/constants/ids';
import { OPPORTUNITY_OBJECT, STD, viewFields } from 'src/utils/views';

const V = VIEWS.lostLeads;

export default defineView({
  universalIdentifier: V.view,
  name: 'Lost leads',
  objectUniversalIdentifier: OPPORTUNITY_OBJECT,
  type: ViewType.TABLE,
  icon: 'IconThumbDown',
  position: 3,
  fields: viewFields(V.fields, [
    ['name', STD.opportunity.fields.name.universalIdentifier, 200],
    ['lostReason', O.lostReason],
    ['leadSource', O.leadSource],
    ['budget', O.budget],
    ['interestedProject', O.interestedProject],
    ['lastContactedAt', O.lastContactedAt],
  ]),
  filters: [
    {
      universalIdentifier: V.filters.stageLost,
      fieldMetadataUniversalIdentifier: O.pipelineStage,
      operand: ViewFilterOperand.IS,
      value: ['LOST'],
    },
  ],
});
