import { createMemoryHistory, createRouter } from 'vue-router';
import store from 'dashboard/store';
import { routes } from '../aiAgent.routes';

vi.mock('dashboard/store', () => ({
  default: { getters: {}, dispatch: vi.fn() },
}));
vi.mock('../AgentLayout.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/GetStarted.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Overview.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Content.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Data.vue', () => ({ default: { template: '<div />' } }));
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
vi.mock('../pages/Traces.vue', () => ({ default: { template: '<div />' } }));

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
