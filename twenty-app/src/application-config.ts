import { defineApplication } from 'twenty-sdk/define';

import {
  WORKSPACE_CUSTOM_APPLICATION_ROLE_UNIVERSAL_IDENTIFIER,
  WORKSPACE_CUSTOM_APPLICATION_UNIVERSAL_IDENTIFIER,
} from 'src/constants/workspace';

// This project is the workspace's Custom application. Name and description
// are kept as Twenty created them so applying does not rename it.
export default defineApplication({
  universalIdentifier: WORKSPACE_CUSTOM_APPLICATION_UNIVERSAL_IDENTIFIER,
  displayName: 'Custom',
  description: '',
  defaultRoleUniversalIdentifier: WORKSPACE_CUSTOM_APPLICATION_ROLE_UNIVERSAL_IDENTIFIER,
});
