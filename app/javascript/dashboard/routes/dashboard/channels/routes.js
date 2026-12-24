import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import { frontendURL } from 'dashboard/helper/URLHelper';

const AddChannel = () => import('./pages/AddChannel.vue');
const ChannelsIndex = () => import('./pages/ChannelsIndex.vue');

const meta = {
  featureFlag: FEATURE_FLAGS.INBOX_MANAGEMENT,
  permissions: ['administrator'],
};

export const routes = [
  {
    path: frontendURL('accounts/:accountId/channels'),
    name: 'channels_index',
    component: ChannelsIndex,
    meta,
  },
  {
    path: frontendURL(
      'accounts/:accountId/channels/add/:kind(website|email)/:step?'
    ),
    name: 'channels_add',
    component: AddChannel,
    meta,
  },
];
