// Workspace-specific identifiers, read from the git-ignored
// workspace.local.json written by `yarn link-workspace`.
//
// This app IS the workspace's Custom application (the only kind of app that
// may ship member-assignable roles and row-level rules). Every workspace has
// its own Custom application with its own IDs, so they are never committed.
import local from './workspace.local.json';

const required = (key: keyof typeof local) => {
  const value = local[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(
      `src/constants/workspace.local.json is missing "${key}". Run \`yarn link-workspace\` first.`,
    );
  }
  return value;
};

export const WORKSPACE_CUSTOM_APPLICATION_UNIVERSAL_IDENTIFIER = required(
  'customApplicationUniversalIdentifier',
);
export const WORKSPACE_CUSTOM_APPLICATION_ROLE_UNIVERSAL_IDENTIFIER = required(
  'customApplicationRoleUniversalIdentifier',
);
