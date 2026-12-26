import {
  getFieldUniversalIdentifier,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { WORKSPACE_CUSTOM_APPLICATION_UNIVERSAL_IDENTIFIER } from 'src/constants/workspace';

export const STD = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS;
export const OPPORTUNITY_OBJECT = STD.opportunity.universalIdentifier;

// Custom objects get a `name` field from the engine. Its universal identifier
// is derived deterministically from the app, the object and the field name.
export const customNameField = (objectUniversalIdentifier: string) =>
  getFieldUniversalIdentifier({
    applicationUniversalIdentifier: WORKSPACE_CUSTOM_APPLICATION_UNIVERSAL_IDENTIFIER,
    objectUniversalIdentifier,
    name: 'name',
  });

export type Column = readonly [
  key: string,
  fieldMetadataUniversalIdentifier: string,
  size?: number,
  isVisible?: boolean,
];

// Turns [key, fieldId, size?, visible?] tuples into view fields, positioned in
// order. `ids` maps each key to the view field's stable universal identifier.
export const viewFields = (
  ids: Readonly<Record<string, string>>,
  columns: readonly Column[],
) =>
  columns.map(([key, fieldMetadataUniversalIdentifier, size = 160, isVisible = true], position) => {
    const universalIdentifier = ids[key];
    if (!universalIdentifier) {
      throw new Error(`No view field id for "${key}" in src/constants/ids.ts`);
    }
    return { universalIdentifier, fieldMetadataUniversalIdentifier, position, isVisible, size };
  });

// Kanban columns in option order, all visible. `ids` maps each option value
// to the column's stable universal identifier.
export const kanbanGroups = (
  ids: Readonly<Record<string, string>>,
  options: readonly (readonly [value: string, ...unknown[]])[],
) =>
  options.map(([fieldValue], position) => {
    const universalIdentifier = ids[fieldValue];
    if (!universalIdentifier) {
      throw new Error(`No kanban column id for "${fieldValue}" in src/constants/ids.ts`);
    }
    return { universalIdentifier, fieldValue, position, isVisible: true };
  });
