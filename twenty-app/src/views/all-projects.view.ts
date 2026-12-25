import { defineView, ViewType } from 'twenty-sdk/define';

import { PROJECT, VIEWS } from 'src/constants/ids';
import { customNameField, viewFields } from 'src/utils/views';

const V = VIEWS.allProjects;
const F = PROJECT.fields;

export default defineView({
  universalIdentifier: V.view,
  name: 'All projects',
  objectUniversalIdentifier: PROJECT.object,
  type: ViewType.TABLE,
  icon: 'IconBuilding',
  position: 0,
  fields: viewFields(V.fields, [
    ['name', customNameField(PROJECT.object), 200],
    ['status', F.status, 130],
    ['city', F.city],
    ['launchDate', F.launchDate],
    ['handoverDate', F.handoverDate],
    ['startingPrice', F.startingPrice],
  ]),
});
