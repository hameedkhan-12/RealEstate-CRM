import { defineView, ViewFilterOperand, ViewSortDirection, ViewType } from 'twenty-sdk/define';

import { UNIT, VIEWS } from 'src/constants/ids';
import { customNameField, viewFields } from 'src/utils/views';

const V = VIEWS.availableUnits;
const F = UNIT.fields;

export default defineView({
  universalIdentifier: V.view,
  name: 'Available units',
  objectUniversalIdentifier: UNIT.object,
  type: ViewType.TABLE,
  icon: 'IconHomeCheck',
  position: 0,
  fields: viewFields(V.fields, [
    ['name', customNameField(UNIT.object), 140],
    ['project', F.project],
    ['tower', F.tower],
    ['unitType', F.unitType, 130],
    ['floor', F.floor, 90],
    ['bedrooms', F.bedrooms, 100],
    ['areaSqft', F.areaSqft, 120],
    ['price', F.price],
  ]),
  filters: [
    {
      universalIdentifier: V.filters.statusAvailable,
      fieldMetadataUniversalIdentifier: F.status,
      operand: ViewFilterOperand.IS,
      value: ['AVAILABLE'],
    },
  ],
  sorts: [
    {
      universalIdentifier: V.sorts.price,
      fieldMetadataUniversalIdentifier: F.price,
      direction: ViewSortDirection.ASC,
    },
  ],
});
