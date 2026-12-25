import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { NAVIGATION } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.tasks,
  type: NavigationMenuItemType.OBJECT,
  name: 'Tasks',
  icon: 'IconCheckbox',
  position: 3,
  parentUniversalIdentifier: NAVIGATION.activityFolder,
  targetObjectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.task.universalIdentifier,
});
