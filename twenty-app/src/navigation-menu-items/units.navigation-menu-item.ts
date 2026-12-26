import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, UNIT } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.units,
  type: NavigationMenuItemType.OBJECT,
  name: 'Units',
  icon: 'IconHome',
  position: 2,
  parentUniversalIdentifier: NAVIGATION.inventoryFolder,
  targetObjectUniversalIdentifier: UNIT.object,
});
