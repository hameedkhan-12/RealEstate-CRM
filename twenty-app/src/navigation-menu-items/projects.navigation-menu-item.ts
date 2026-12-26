import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, PROJECT } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.projects,
  type: NavigationMenuItemType.OBJECT,
  name: 'Projects',
  icon: 'IconBuilding',
  position: 0,
  parentUniversalIdentifier: NAVIGATION.inventoryFolder,
  targetObjectUniversalIdentifier: PROJECT.object,
});
