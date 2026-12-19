import { frontendURL } from '../../../../helper/URLHelper';

// Settings → AI agent moved to its own tab. Old links and bookmarks land on Get started.
export default {
  routes: [
    {
      path: frontendURL('accounts/:accountId/settings/ai-agent/:rest(.*)*'),
      redirect: to => ({
        name: 'ai_agent_get_started',
        params: { accountId: to.params.accountId },
      }),
    },
  ],
};
