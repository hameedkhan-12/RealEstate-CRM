import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.activityFolder,
  type: NavigationMenuItemType.FOLDER,
  name: 'Activity',
  icon: 'IconActivity',
  position: 2,
});
