import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.availableUnits,
  type: NavigationMenuItemType.VIEW,
  name: 'Available units',
  icon: 'IconHomeCheck',
  position: 3,
  parentUniversalIdentifier: NAVIGATION.inventoryFolder,
  viewUniversalIdentifier: VIEWS.availableUnits.view,
});
