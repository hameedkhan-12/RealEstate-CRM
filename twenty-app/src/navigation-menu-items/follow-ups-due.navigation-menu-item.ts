import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.followUpsDue,
  type: NavigationMenuItemType.VIEW,
  name: 'Follow-ups due',
  icon: 'IconCalendarDue',
  position: 1,
  parentUniversalIdentifier: NAVIGATION.salesFolder,
  viewUniversalIdentifier: VIEWS.followUpsDue.view,
});
