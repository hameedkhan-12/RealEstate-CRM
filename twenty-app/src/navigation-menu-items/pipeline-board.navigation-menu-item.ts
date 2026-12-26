import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { NAVIGATION, VIEWS } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.pipelineBoard,
  type: NavigationMenuItemType.VIEW,
  name: 'Pipeline board',
  icon: 'IconLayoutKanban',
  position: 0,
  parentUniversalIdentifier: NAVIGATION.salesFolder,
  viewUniversalIdentifier: VIEWS.pipelineBoard.view,
});
