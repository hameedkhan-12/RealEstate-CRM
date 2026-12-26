import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.inventoryFolder,
  type: NavigationMenuItemType.FOLDER,
  name: 'Inventory',
  icon: 'IconBuilding',
  position: 1,
});
