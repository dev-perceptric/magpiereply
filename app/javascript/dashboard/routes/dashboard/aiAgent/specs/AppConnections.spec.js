import { flushPromises, mount } from '@vue/test-utils';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import AppConnections from '../components/AppConnections.vue';

const replace = vi.fn();
let query = {};

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query, params: { accountId: '1' } }),
  useRouter: () => ({ replace }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { apps: vi.fn(), connectApp: vi.fn(), disconnectApp: vi.fn() },
}));

const apps = [
  {
    provider: 'stripe',
    name: 'Stripe',
    available: true,
    status: 'connected',
    error: null,
  },
  {
    provider: 'linear',
    name: 'Linear',
    available: true,
    status: 'not_connected',
    error: null,
  },
  {
    provider: 'hubspot',
    name: 'HubSpot',
    available: false,
    status: 'not_connected',
    error: null,
  },
  {
    provider: 'shopify',
    name: 'Shopify',
    available: false,
    status: 'not_connected',
    error: null,
  },
];

const mountIt = async () => {
  aiAgentAPI.apps.mockResolvedValue({ data: { apps } });
  const wrapper = mount(AppConnections);
  await flushPromises();
  return wrapper;
};

describe('Settings → AI agent → Apps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = {};
    sessionStorage.clear();
  });

  it('shows each app with its state, and keeps apps that need setup closed', async () => {
    const wrapper = await mountIt();
    const text = wrapper.text();

    expect(text).toContain('AI_AGENT_SETTINGS.APPS.CONNECTED');
    expect(text).toContain('AI_AGENT_SETTINGS.APPS.NEEDS_SETUP');
    const buttons = wrapper.findAll('button');
    expect(buttons).toHaveLength(4);
    expect(buttons[2].attributes('disabled')).toBeDefined();
  });

  it("sends the admin to the app's own sign-in page", async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true,
    });
    aiAgentAPI.connectApp.mockResolvedValue({
      data: { authorize_url: 'https://mcp.linear.app/authorize?state=s' },
    });
    const wrapper = await mountIt();

    await wrapper.findAll('button')[1].trigger('click');
    await flushPromises();

    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith('linear');
    expect(assign).toHaveBeenCalledWith(
      'https://mcp.linear.app/authorize?state=s'
    );
  });

  it('asks for the store address before signing in to Shopify', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true,
    });
    aiAgentAPI.connectApp.mockResolvedValue({
      data: {
        authorize_url: 'https://acme.myshopify.com/admin/oauth/authorize',
      },
    });
    aiAgentAPI.apps.mockResolvedValue({
      data: {
        apps: apps.map(app =>
          app.provider === 'shopify' ? { ...app, available: true } : app
        ),
      },
    });
    const wrapper = mount(AppConnections);
    await flushPromises();

    expect(wrapper.find('input').exists()).toBe(false);
    await wrapper.findAll('button')[3].trigger('click');
    expect(aiAgentAPI.connectApp).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE');

    await wrapper.find('input').setValue('acme.myshopify.com');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith(
      'shopify',
      'acme.myshopify.com'
    );
    expect(assign).toHaveBeenCalledWith(
      'https://acme.myshopify.com/admin/oauth/authorize'
    );
  });

  it('forgets a Content sign-in the admin backed out of when Shopify is connected here', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true,
    });
    sessionStorage.setItem('magpie.importSignIn', 'shopify');
    aiAgentAPI.connectApp.mockResolvedValue({
      data: {
        authorize_url: 'https://acme.myshopify.com/admin/oauth/authorize',
      },
    });
    aiAgentAPI.apps.mockResolvedValue({
      data: {
        apps: apps.map(app =>
          app.provider === 'shopify' ? { ...app, available: true } : app
        ),
      },
    });
    const wrapper = mount(AppConnections);
    await flushPromises();

    await wrapper.findAll('button')[3].trigger('click');
    await wrapper.find('input').setValue('acme.myshopify.com');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(sessionStorage.getItem('magpie.importSignIn')).toBeNull();
    expect(assign).toHaveBeenCalled();
  });

  it('disconnects an app', async () => {
    aiAgentAPI.disconnectApp.mockResolvedValue({});
    const wrapper = await mountIt();

    await wrapper.findAll('button')[0].trigger('click');
    await flushPromises();

    expect(aiAgentAPI.disconnectApp).toHaveBeenCalledWith('stripe');
  });

  it('says how the sign-in went when the admin comes back', async () => {
    query = {
      app: 'stripe',
      result: 'connected',
      message: 'Stripe is connected.',
    };
    await mountIt();

    expect(useAlert).toHaveBeenCalledWith('Stripe is connected.');
    expect(replace).toHaveBeenCalledWith({ query: {} });
  });

  it('connecting Shopify here only connects it: the message shows and no import starts', async () => {
    query = {
      tab: 'connectors',
      app: 'shopify',
      result: 'connected',
      message: 'Shopify is connected.',
    };
    await mountIt();

    expect(useAlert).toHaveBeenCalledWith('Shopify is connected.');
    expect(replace).toHaveBeenCalledWith({ query: { tab: 'connectors' } });
  });

  it("passes a Shopify sign-in started from Content's Import dialog on to Content", async () => {
    query = {
      tab: 'connectors',
      app: 'shopify',
      result: 'connected',
      message: 'Shopify is connected.',
    };
    sessionStorage.setItem('magpie.importSignIn', 'shopify');
    await mountIt();

    expect(useAlert).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith({
      name: 'ai_agent_content',
      params: { accountId: '1' },
      query: {
        app: 'shopify',
        result: 'connected',
        message: 'Shopify is connected.',
      },
    });
    // Content reads and clears it when it finishes the import.
    expect(sessionStorage.getItem('magpie.importSignIn')).toBe('shopify');
  });
});
