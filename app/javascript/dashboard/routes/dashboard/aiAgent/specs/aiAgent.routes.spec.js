import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import store from 'dashboard/store';
import { routes } from '../aiAgent.routes';

vi.mock('dashboard/store', () => ({
  default: { getters: {}, dispatch: vi.fn() },
}));
vi.mock('../AgentLayout.vue', () => ({
  default: { template: '<div><router-view /></div>' },
}));
vi.mock('../pages/GetStarted.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/SetupWizard.vue', () => ({
  default: { template: '<div data-setup />' },
}));
vi.mock('../pages/Overview.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Content.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Data.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Connectors.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/ConnectorApp.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Connector.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Guidance.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Observations.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/SavedReplies.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Glossary.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Attributes.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Escalation.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Procedures.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Procedure.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Tests.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Versions.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Deploy.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Performance.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Agent.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Tools.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Sessions.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Session.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Spend.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Review.vue', () => ({
  default: { props: ['setId'], template: '<div data-review>{{ setId }}</div>' },
}));

const webInbox = { id: 1, name: 'Site', channel_type: 'Channel::WebWidget' };

const openChannels = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
  });
  await router.push('/app/accounts/1/ai-agent/channels');
  return router.currentRoute.value;
};

describe('the old channels link', () => {
  beforeEach(() => {
    store.getters = { 'inboxes/getInboxes': [] };
    store.dispatch.mockReset();
  });

  it('waits for the inbox list and opens the first channel', async () => {
    store.dispatch.mockImplementation(async () => {
      store.getters = { 'inboxes/getInboxes': [webInbox] };
    });
    const route = await openChannels();
    expect(store.dispatch).toHaveBeenCalledWith('inboxes/get');
    expect(route.name).toBe('ai_agent_deploy');
    expect(route.params.channel).toBe('chat');
    expect(route.params.accountId).toBe('1');
  });

  it('does not fetch again when the inboxes are already loaded', async () => {
    store.getters = { 'inboxes/getInboxes': [webInbox] };
    const route = await openChannels();
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(route.name).toBe('ai_agent_deploy');
  });

  it('opens Get started when the account has no inboxes', async () => {
    const route = await openChannels();
    expect(route.name).toBe('ai_agent_get_started');
  });
});

describe('the rule pages', () => {
  it('resolve by name to their paths, for admins', () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    [
      ['ai_agent_observations', 'observations'],
      ['ai_agent_saved_replies', 'saved-replies'],
      ['ai_agent_glossary', 'glossary'],
    ].forEach(([name, path]) => {
      const resolved = router.resolve({ name, params: { accountId: 1 } });
      expect(resolved.path).toBe(`/app/accounts/1/ai-agent/${path}`);
      expect(resolved.meta.permissions).toEqual(['administrator']);
    });
  });
});

describe('the Connectors routes', () => {
  const at = async path => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(`/app/accounts/1/ai-agent/${path}`);
    return router.currentRoute.value;
  };

  it('keep a sign-in that returns to the old tab on Data', async () => {
    const route = await at('data?tab=connectors&app=stripe&result=connected');
    expect(route.name).toBe('ai_agent_connectors');
    expect(route.query).toEqual({ app: 'stripe', result: 'connected' });
    expect((await at('data?tab=tests')).name).toBe('ai_agent_data');
  });

  it('tell a new connector, a saved one and an app apart', async () => {
    expect((await at('connectors/new')).name).toBe('ai_agent_connector_new');
    expect((await at('connectors/3')).name).toBe('ai_agent_connector');
    expect((await at('connectors/apps/hubspot')).name).toBe(
      'ai_agent_connector_app'
    );
  });
});

describe('the Agent and Tools routes', () => {
  it('resolve by name to their paths', () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    expect(
      router.resolve({ name: 'ai_agent_agent', params: { accountId: 1 } }).path
    ).toBe('/app/accounts/1/ai-agent/agent');
    expect(
      router.resolve({ name: 'ai_agent_tools', params: { accountId: 1 } }).path
    ).toBe('/app/accounts/1/ai-agent/tools');
  });
});

describe('the Sessions and Spend routes', () => {
  const router = createRouter({ history: createMemoryHistory(), routes });

  it('resolve by name to their paths', () => {
    const at = (name, params = {}) =>
      router.resolve({ name, params: { accountId: 1, ...params } }).path;
    expect(at('ai_agent_sessions')).toBe('/app/accounts/1/ai-agent/sessions');
    expect(at('ai_agent_session', { conversationId: 7 })).toBe(
      '/app/accounts/1/ai-agent/sessions/7'
    );
    expect(at('ai_agent_spend')).toBe('/app/accounts/1/ai-agent/spend');
  });

  it('sends the old traces path to Sessions', async () => {
    await router.push('/app/accounts/1/ai-agent/traces');
    expect(router.currentRoute.value.name).toBe('ai_agent_sessions');
  });
});

describe('the setup wizard route', () => {
  it('has the panel to itself, without the AI Agent menu', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push({
      name: 'ai_agent_setup',
      params: { accountId: 1, step: 'voice' },
    });
    const { path, matched, meta } = router.currentRoute.value;
    expect(path).toBe('/app/accounts/1/ai-agent/setup/voice');
    expect(matched).toHaveLength(1);
    expect(meta.permissions).toEqual(['administrator']);
  });
});

describe('the review route', () => {
  it('ai_agent_review renders Review with the setId', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/app/accounts/1/ai-agent/review/12');
    expect(router.currentRoute.value.name).toBe('ai_agent_review');
    const wrapper = mount(
      { template: '<router-view />' },
      { global: { plugins: [router] } }
    );
    expect(wrapper.find('[data-review]').text()).toBe('12');
  });
});
