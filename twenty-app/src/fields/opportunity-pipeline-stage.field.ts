import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { OPPORTUNITY_FIELDS } from 'src/constants/ids';
import { PIPELINE_STAGE } from 'src/constants/options';
import { quoted, selectOptions } from 'src/utils/fields';

// Our pipeline. Twenty's built-in `stage` field is left untouched and kept
// out of every view this app defines.
export default defineField({
  universalIdentifier: OPPORTUNITY_FIELDS.pipelineStage,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier,
  type: FieldType.SELECT,
  name: 'pipelineStage',
  label: 'Pipeline stage',
  icon: 'IconProgress',
  defaultValue: quoted('NEW_LEAD'),
  isNullable: false,
  options: selectOptions(PIPELINE_STAGE),
});
