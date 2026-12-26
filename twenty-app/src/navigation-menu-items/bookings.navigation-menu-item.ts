import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.bookings,
  type: NavigationMenuItemType.VIEW,
  name: 'Bookings',
  icon: 'IconFileCheck',
  position: 2,
  parentUniversalIdentifier: NAVIGATION.activityFolder,
  viewUniversalIdentifier: VIEWS.activeBookings.view,
});
