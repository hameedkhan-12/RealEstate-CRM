import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

import { FACING, UNIT_STATUS, UNIT_TYPE } from 'src/constants/options';
import { BOOKING, PROJECT, TOWER, UNIT } from 'src/constants/ids';
import { inline, manyToOne, oneToMany, PKR_DEFAULT, quoted, selectOptions } from 'src/utils/fields';

const F = UNIT.fields;

export default defineObject({
  universalIdentifier: UNIT.object,
  nameSingular: 'unit',
  namePlural: 'units',
  labelSingular: 'Unit',
  labelPlural: 'Units',
  description: 'A sellable unit: apartment, shop, office, villa or plot. Name = unit number.',
  icon: 'IconHome',
  fields: [
    {
      universalIdentifier: F.unitType,
      type: FieldType.SELECT,
      name: 'unitType',
      label: 'Unit type',
      icon: 'IconCategory',
      options: selectOptions(UNIT_TYPE),
    },
    {
      universalIdentifier: F.floor,
      type: FieldType.NUMBER,
      name: 'floor',
      label: 'Floor',
      icon: 'IconStairs',
      universalSettings: { dataType: NumberDataType.INT, decimals: 0 },
    },
    {
      universalIdentifier: F.bedrooms,
      type: FieldType.NUMBER,
      name: 'bedrooms',
      label: 'Bedrooms',
      icon: 'IconBed',
      universalSettings: { dataType: NumberDataType.INT, decimals: 0 },
    },
    {
      universalIdentifier: F.areaSqft,
      type: FieldType.NUMBER,
      name: 'areaSqft',
      label: 'Area (sq ft)',
      icon: 'IconRuler',
      universalSettings: { dataType: NumberDataType.FLOAT, decimals: 2 },
    },
    {
      universalIdentifier: F.price,
      type: FieldType.CURRENCY,
      name: 'price',
      label: 'Price',
      icon: 'IconCurrency',
      defaultValue: PKR_DEFAULT,
    },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      defaultValue: quoted('AVAILABLE'),
      isNullable: false,
      options: selectOptions(UNIT_STATUS),
    },
    {
      universalIdentifier: F.facing,
      type: FieldType.SELECT,
      name: 'facing',
      label: 'Facing',
      icon: 'IconCompass',
      options: selectOptions(FACING),
    },
    {
      universalIdentifier: F.holdExpiresAt,
      type: FieldType.DATE_TIME,
      name: 'holdExpiresAt',
      label: 'Hold expires at',
      description: 'Filled when the unit is HELD',
      icon: 'IconHourglass',
    },
    inline(
      manyToOne({
        universalIdentifier: F.project,
        objectUniversalIdentifier: UNIT.object,
        name: 'project',
        label: 'Project',
        icon: 'IconBuilding',
        targetObjectUniversalIdentifier: PROJECT.object,
        targetFieldUniversalIdentifier: PROJECT.fields.units,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.tower,
        objectUniversalIdentifier: UNIT.object,
        name: 'tower',
        label: 'Tower',
        icon: 'IconBuildingSkyscraper',
        targetObjectUniversalIdentifier: TOWER.object,
        targetFieldUniversalIdentifier: TOWER.fields.units,
      }),
    ),
    inline(
      oneToMany({
        universalIdentifier: F.bookings,
        objectUniversalIdentifier: UNIT.object,
        name: 'bookings',
        label: 'Bookings',
        icon: 'IconFileCheck',
        targetObjectUniversalIdentifier: BOOKING.object,
        targetFieldUniversalIdentifier: BOOKING.fields.unit,
      }),
    ),
  ],
});
