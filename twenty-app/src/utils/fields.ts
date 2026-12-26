import { FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';

// Subset of Twenty's tag colors used by this app.
type TagColor =
  | 'gray'
  | 'blue'
  | 'purple'
  | 'yellow'
  | 'orange'
  | 'pink'
  | 'green'
  | 'red'
  | 'sky'
  | 'turquoise';

export type OptionSpec = readonly [value: string, label: string, color?: TagColor];

// Builds SELECT / MULTI_SELECT options with positions in declaration order.
export const selectOptions = (specs: readonly OptionSpec[]) =>
  specs.map(([value, label, color], position) => ({
    value,
    label,
    position,
    ...(color ? { color } : {}),
  }));

// Literal defaults must carry inner single quotes ("'VALUE'"); unquoted
// literals trigger a build warning and are not treated as literals.
export const quoted = (value: string) => `'${value}'`;

export const PKR = 'PKR';

// CURRENCY default: no amount, currency code PKR.
export const PKR_DEFAULT = { amountMicros: null, currencyCode: quoted(PKR) };

type RelationEnd = {
  universalIdentifier: string;
  name: string;
  label: string;
  icon?: string;
  description?: string;
  // Object the field lives on.
  objectUniversalIdentifier: string;
  // The other side of the relation.
  targetObjectUniversalIdentifier: string;
  targetFieldUniversalIdentifier: string;
};

// The side that holds the foreign key. Nullable; deleting the target sets
// this field to null (CASCADE is not allowed towards objects we don't own,
// and we never want deleting a project to silently delete units).
export const manyToOne = (end: RelationEnd) => ({
  universalIdentifier: end.universalIdentifier,
  objectUniversalIdentifier: end.objectUniversalIdentifier,
  type: FieldType.RELATION as const,
  name: end.name,
  label: end.label,
  ...(end.icon ? { icon: end.icon } : {}),
  ...(end.description ? { description: end.description } : {}),
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier:
    end.targetObjectUniversalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier:
    end.targetFieldUniversalIdentifier,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
  },
});

// The inverse (list) side.
export const oneToMany = (end: RelationEnd) => ({
  universalIdentifier: end.universalIdentifier,
  objectUniversalIdentifier: end.objectUniversalIdentifier,
  type: FieldType.RELATION as const,
  name: end.name,
  label: end.label,
  ...(end.icon ? { icon: end.icon } : {}),
  ...(end.description ? { description: end.description } : {}),
  relationTargetObjectMetadataUniversalIdentifier:
    end.targetObjectUniversalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier:
    end.targetFieldUniversalIdentifier,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});

// Inline object fields must not repeat objectUniversalIdentifier.
export const inline = <T extends { objectUniversalIdentifier: string }>(
  field: T,
): Omit<T, 'objectUniversalIdentifier'> => {
  // oxlint-disable-next-line no-unused-vars
  const { objectUniversalIdentifier: _ignored, ...rest } = field;
  return rest;
};
