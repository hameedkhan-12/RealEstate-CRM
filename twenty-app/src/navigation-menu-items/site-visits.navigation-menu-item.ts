import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.siteVisits,
  type: NavigationMenuItemType.VIEW,
  name: 'Site visits',
  icon: 'IconMapPin',
  position: 0,
  parentUniversalIdentifier: NAVIGATION.activityFolder,
  viewUniversalIdentifier: VIEWS.upcomingVisits.view,
});
