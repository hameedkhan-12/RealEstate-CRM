import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

import { TOWER_STATUS } from 'src/constants/options';
import { PROJECT, TOWER, UNIT } from 'src/constants/ids';
import { inline, manyToOne, oneToMany, selectOptions } from 'src/utils/fields';

const F = TOWER.fields;

export default defineObject({
  universalIdentifier: TOWER.object,
  nameSingular: 'tower',
  namePlural: 'towers',
  labelSingular: 'Tower',
  labelPlural: 'Towers',
  description: 'A tower, phase or block inside a project.',
  icon: 'IconBuildingSkyscraper',
  fields: [
    {
      universalIdentifier: F.floors,
      type: FieldType.NUMBER,
      name: 'floors',
      label: 'Floors',
      icon: 'IconStairs',
      universalSettings: { dataType: NumberDataType.INT, decimals: 0 },
    },
    { universalIdentifier: F.handoverDate, type: FieldType.DATE, name: 'handoverDate', label: 'Handover date', icon: 'IconKey' },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      options: selectOptions(TOWER_STATUS),
    },
    inline(
      manyToOne({
        universalIdentifier: F.project,
        objectUniversalIdentifier: TOWER.object,
        name: 'project',
        label: 'Project',
        icon: 'IconBuilding',
        targetObjectUniversalIdentifier: PROJECT.object,
        targetFieldUniversalIdentifier: PROJECT.fields.towers,
      }),
    ),
    inline(
      oneToMany({
        universalIdentifier: F.units,
        objectUniversalIdentifier: TOWER.object,
        name: 'units',
        label: 'Units',
        icon: 'IconHome',
        targetObjectUniversalIdentifier: UNIT.object,
        targetFieldUniversalIdentifier: UNIT.fields.tower,
      }),
    ),
  ],
});
