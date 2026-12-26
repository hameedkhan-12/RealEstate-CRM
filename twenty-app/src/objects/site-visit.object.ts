import {
  defineObject,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { SITE_VISIT_OUTCOME, SITE_VISIT_STATUS } from 'src/constants/options';
import {
  OPPORTUNITY_FIELDS,
  PERSON_FIELDS,
  PROJECT,
  SITE_VISIT,
  WORKSPACE_MEMBER_FIELDS,
} from 'src/constants/ids';
import { inline, manyToOne, quoted, selectOptions } from 'src/utils/fields';

const F = SITE_VISIT.fields;
const STD = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS;

export default defineObject({
  universalIdentifier: SITE_VISIT.object,
  nameSingular: 'siteVisit',
  namePlural: 'siteVisits',
  labelSingular: 'Site Visit',
  labelPlural: 'Site Visits',
  description: 'A scheduled or completed visit by a lead to a project site.',
  icon: 'IconMapPin',
  fields: [
    { universalIdentifier: F.scheduledAt, type: FieldType.DATE_TIME, name: 'scheduledAt', label: 'Scheduled at', icon: 'IconCalendarEvent' },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      defaultValue: quoted('SCHEDULED'),
      options: selectOptions(SITE_VISIT_STATUS),
    },
    {
      universalIdentifier: F.outcome,
      type: FieldType.SELECT,
      name: 'outcome',
      label: 'Outcome',
      icon: 'IconFlag',
      options: selectOptions(SITE_VISIT_OUTCOME),
    },
    { universalIdentifier: F.notes, type: FieldType.RICH_TEXT, name: 'notes', label: 'Notes', icon: 'IconNotes' },
    inline(
      manyToOne({
        universalIdentifier: F.opportunity,
        objectUniversalIdentifier: SITE_VISIT.object,
        name: 'opportunity',
        label: 'Opportunity',
        icon: 'IconTargetArrow',
        targetObjectUniversalIdentifier: STD.opportunity.universalIdentifier,
        targetFieldUniversalIdentifier: OPPORTUNITY_FIELDS.siteVisits,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.person,
        objectUniversalIdentifier: SITE_VISIT.object,
        name: 'person',
        label: 'Person',
        icon: 'IconUser',
        targetObjectUniversalIdentifier: STD.person.universalIdentifier,
        targetFieldUniversalIdentifier: PERSON_FIELDS.siteVisits,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.project,
        objectUniversalIdentifier: SITE_VISIT.object,
        name: 'project',
        label: 'Project',
        icon: 'IconBuilding',
        targetObjectUniversalIdentifier: PROJECT.object,
        targetFieldUniversalIdentifier: PROJECT.fields.siteVisits,
      }),
    ),
    inline(
      manyToOne({
        universalIdentifier: F.assignedAgent,
        objectUniversalIdentifier: SITE_VISIT.object,
        name: 'assignedAgent',
        label: 'Assigned agent',
        icon: 'IconUserCircle',
        targetObjectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
        targetFieldUniversalIdentifier: WORKSPACE_MEMBER_FIELDS.assignedSiteVisits,
      }),
    ),
  ],
});
