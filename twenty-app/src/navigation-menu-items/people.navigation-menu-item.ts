import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'twenty-sdk/define';

import { NAVIGATION } from 'src/constants/ids';

export default defineNavigationMenuItem({
  universalIdentifier: NAVIGATION.people,
  type: NavigationMenuItemType.OBJECT,
  name: 'People',
  icon: 'IconUser',
  position: 3,
  parentUniversalIdentifier: NAVIGATION.salesFolder,
  targetObjectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
});
