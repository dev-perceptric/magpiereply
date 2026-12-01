import { frontendURL } from '../../../../helper/URLHelper';
import SettingsWrapper from '../SettingsWrapper.vue';
import Billing from './Index.vue';

// MagpieReply Cloud billing. The page shows "unavailable" on installs without Stripe keys; the sidebar link only
// appears when the account has billing (docs/billing.md).
export default {
  routes: [
    {
      path: frontendURL('accounts/:accountId/settings/billing'),
      meta: {
        permissions: ['administrator'],
      },
      component: SettingsWrapper,
      children: [
        {
          path: '',
          name: 'billing_settings_index',
          component: Billing,
          meta: {
            permissions: ['administrator'],
          },
        },
      ],
    },
  ],
};
