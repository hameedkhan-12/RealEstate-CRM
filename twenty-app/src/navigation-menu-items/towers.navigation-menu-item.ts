import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, TOWER } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.towers,
  type: NavigationMenuItemType.OBJECT,
  name: 'Towers',
  icon: 'IconBuildingSkyscraper',
  position: 1,
  parentUniversalIdentifier: NAVIGATION.inventoryFolder,
  targetObjectUniversalIdentifier: TOWER.object,
});
