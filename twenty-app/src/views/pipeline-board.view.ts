import { defineView, ViewType } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS as O, VIEW_GROUPS, VIEWS } from 'src/constants/ids';
import { PIPELINE_STAGE } from 'src/constants/options';
import { kanbanGroups, OPPORTUNITY_OBJECT, STD, viewFields } from 'src/utils/views';

const V = VIEWS.pipelineBoard;

// One column per pipelineStage option, in pipeline order. The field is
// non-nullable, so there is no "No value" column.
export default defineView({
  universalIdentifier: V.view,
  name: 'Pipeline board',
  objectUniversalIdentifier: OPPORTUNITY_OBJECT,
  type: ViewType.KANBAN,
  icon: 'IconLayoutKanban',
  position: 0,
  mainGroupByFieldMetadataUniversalIdentifier: O.pipelineStage,
  groups: kanbanGroups(VIEW_GROUPS.pipelineBoard, PIPELINE_STAGE),
  fields: viewFields(V.fields, [
    ['name', STD.opportunity.fields.name.universalIdentifier, 200],
    ['pipelineStage', O.pipelineStage, 160, false],
    ['budget', O.budget],
    ['interestedProject', O.interestedProject],
    ['leadSource', O.leadSource],
    ['temperature', O.temperature],
    ['nextFollowUpAt', O.nextFollowUpAt],
  ]),
});
