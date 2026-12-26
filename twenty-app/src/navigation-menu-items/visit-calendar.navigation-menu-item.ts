import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.visitCalendar,
  type: NavigationMenuItemType.VIEW,
  name: 'Visit calendar',
  icon: 'IconCalendar',
  position: 1,
  parentUniversalIdentifier: NAVIGATION.activityFolder,
  viewUniversalIdentifier: VIEWS.visitCalendar.view,
});
