import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.hotLeads,
  type: NavigationMenuItemType.VIEW,
  name: 'Hot leads',
  icon: 'IconFlame',
  position: 2,
  parentUniversalIdentifier: NAVIGATION.salesFolder,
  viewUniversalIdentifier: VIEWS.hotLeads.view,
});
