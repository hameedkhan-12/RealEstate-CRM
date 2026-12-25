import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.salesFolder,
  type: NavigationMenuItemType.FOLDER,
  name: 'Sales',
  icon: 'IconTargetArrow',
  position: 0,
});
