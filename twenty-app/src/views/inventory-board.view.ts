import { defineView, ViewType } from 'twenty-sdk/define';

import { UNIT, VIEW_GROUPS, VIEWS } from 'src/constants/ids';
import { UNIT_STATUS } from 'src/constants/options';
import { customNameField, kanbanGroups, viewFields } from 'src/utils/views';

const V = VIEWS.inventoryBoard;
const F = UNIT.fields;

// One column per Unit.status option (non-nullable, so no "No value" column).
export default defineView({
  universalIdentifier: V.view,
  name: 'Inventory board',
  objectUniversalIdentifier: UNIT.object,
  type: ViewType.KANBAN,
  icon: 'IconLayoutKanban',
  position: 1,
  mainGroupByFieldMetadataUniversalIdentifier: F.status,
  groups: kanbanGroups(VIEW_GROUPS.inventoryBoard, UNIT_STATUS),
  fields: viewFields(V.fields, [
    ['name', customNameField(UNIT.object), 140],
    ['status', F.status, 160, false],
    ['project', F.project],
    ['tower', F.tower],
    ['unitType', F.unitType],
    ['price', F.price],
  ]),
});
