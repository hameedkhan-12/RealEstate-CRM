import {
  defineObject,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { PROJECT_STATUS } from 'src/constants/options';
import { OPPORTUNITY_FIELDS, PROJECT, SITE_VISIT, TOWER, UNIT } from 'src/constants/ids';
import { inline, oneToMany, PKR_DEFAULT, quoted, selectOptions } from 'src/utils/fields';

const F = PROJECT.fields;

export default defineObject({
  universalIdentifier: PROJECT.object,
  nameSingular: 'project',
  namePlural: 'projects',
  labelSingular: 'Project',
  labelPlural: 'Projects',
  description: 'A real estate development (society, building or scheme).',
  icon: 'IconBuilding',
  fields: [
    { universalIdentifier: F.city, type: FieldType.TEXT, name: 'city', label: 'City', icon: 'IconMap' },
    {
      universalIdentifier: F.locality,
      type: FieldType.TEXT,
      name: 'locality',
      label: 'Locality',
      description: 'Area or neighbourhood',
      icon: 'IconMapPin',
    },
    { universalIdentifier: F.address, type: FieldType.ADDRESS, name: 'siteAddress', label: 'Address', icon: 'IconMap2' },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      defaultValue: quoted('PRE_LAUNCH'),
      options: selectOptions(PROJECT_STATUS),
    },
    { universalIdentifier: F.launchDate, type: FieldType.DATE, name: 'launchDate', label: 'Launch date', icon: 'IconRocket' },
    { universalIdentifier: F.handoverDate, type: FieldType.DATE, name: 'handoverDate', label: 'Handover date', icon: 'IconKey' },
    {
      universalIdentifier: F.startingPrice,
      type: FieldType.CURRENCY,
      name: 'startingPrice',
      label: 'Starting price',
      icon: 'IconCurrency',
      defaultValue: PKR_DEFAULT,
    },
    { universalIdentifier: F.description, type: FieldType.RICH_TEXT, name: 'description', label: 'Description', icon: 'IconFileText' },
    inline(
      oneToMany({
        universalIdentifier: F.towers,
        objectUniversalIdentifier: PROJECT.object,
        name: 'towers',
        label: 'Towers',
        icon: 'IconBuildingSkyscraper',
        targetObjectUniversalIdentifier: TOWER.object,
        targetFieldUniversalIdentifier: TOWER.fields.project,
      }),
    ),
    inline(
      oneToMany({
        universalIdentifier: F.units,
        objectUniversalIdentifier: PROJECT.object,
        name: 'units',
        label: 'Units',
        icon: 'IconHome',
        targetObjectUniversalIdentifier: UNIT.object,
        targetFieldUniversalIdentifier: UNIT.fields.project,
      }),
    ),
    inline(
      oneToMany({
        universalIdentifier: F.interestedOpportunities,
        objectUniversalIdentifier: PROJECT.object,
        name: 'interestedOpportunities',
        label: 'Interested opportunities',
        icon: 'IconTargetArrow',
        targetObjectUniversalIdentifier:
          STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
        targetFieldUniversalIdentifier: OPPORTUNITY_FIELDS.interestedProject,
      }),
    ),
    inline(
      oneToMany({
        universalIdentifier: F.siteVisits,
        objectUniversalIdentifier: PROJECT.object,
        name: 'siteVisits',
        label: 'Site visits',
        icon: 'IconMapPin',
        targetObjectUniversalIdentifier: SITE_VISIT.object,
        targetFieldUniversalIdentifier: SITE_VISIT.fields.project,
      }),
    ),
  ],
});
