import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Connectors from '../pages/Connectors.vue';
import ActionMenu from '../components/ActionMenu.vue';
import ShopifyStoreDialog from '../components/ShopifyStoreDialog.vue';
import { rememberImportSignIn } from '../constants/imports';

withFullI18n();

const replace = vi.fn();
const push = vi.fn();
let query = {};
vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query, params: { accountId: '1' } }),
  useRouter: () => ({ replace, push }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    apps: vi.fn(),
    connectApp: vi.fn(),
    disconnectApp: vi.fn(),
    connectors: vi.fn(),
    setConnectorEnabled: vi.fn(),
  },
}));

const app = (provider, name, extra = {}) => ({
  provider,
  name,
  available: true,
  status: 'not_connected',
  error: null,
  ...extra,
});
const APPS = [
  app('stripe', 'Stripe', { status: 'connected' }),
  app('hubspot', 'HubSpot', {
    status: 'connected',
    lookups: [
      { key: 'contact', enabled: true },
      { key: 'tickets', enabled: true },
      { key: 'deals', enabled: false },
    ],
  }),
  app('linear', 'Linear', { available: false }),
  app('shopify', 'Shopify'),
];
const LOYALTY = {
  id: 3,
  name: 'Loyalty points',
  fields: ['points', 'tier'],
  enabled: true,
  last_error: null,
};

const mountPage = async ({ apps = APPS, connectors = [LOYALTY] } = {}) => {
  aiAgentAPI.apps.mockResolvedValue({ data: { apps } });
  aiAgentAPI.connectors.mockResolvedValue({ data: { connectors } });
  const wrapper = mount(Connectors, {
    global: {
      stubs: {
        'router-link': { template: '<a><slot /></a>' },
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
  return wrapper;
};
const watchLeaving = () => {
  const assign = vi.fn();
  Object.defineProperty(window, 'location', {
    value: { assign },
    writable: true,
  });
  return assign;
};

describe('Connectors page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    query = {};
    sessionStorage.clear();
  });

  it('shows connected apps, custom connectors and the apps left to connect', async () => {
    const wrapper = await mountPage();
    expect(wrapper.findAll('h2').map(title => title.text())).toEqual([
      'Connected',
      'Custom connectors',
      'Apps',
    ]);
    expect(wrapper.find('[data-test="app-hubspot"]').text()).toContain(
      '2 records on'
    );
    expect(wrapper.find('[data-test="connector-3"]').text()).toContain(
      '2 fields'
    );
    expect(wrapper.find('[data-test="connect-linear"]').text()).toContain(
      'Needs setup'
    );
    expect(
      wrapper.find('[data-test="connect-linear"]').attributes('disabled')
    ).toBeDefined();
  });

  it('leaves out the sections with nothing in them', async () => {
    const wrapper = await mountPage({
      apps: [app('stripe', 'Stripe')],
      connectors: [],
    });
    expect(wrapper.findAll('h2').map(title => title.text())).toEqual(['Apps']);
  });

  it("sends the admin to the app's own sign-in page", async () => {
    const assign = watchLeaving();
    aiAgentAPI.connectApp.mockResolvedValue({
      data: { authorize_url: 'https://connect.stripe.test/authorize' },
    });
    const wrapper = await mountPage({ apps: [app('stripe', 'Stripe')] });
    await wrapper.find('[data-test="connect-stripe"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith('stripe');
    expect(assign).toHaveBeenCalledWith(
      'https://connect.stripe.test/authorize'
    );
  });

  it('asks for the store address before signing in to Shopify', async () => {
    const assign = watchLeaving();
    aiAgentAPI.connectApp.mockResolvedValue({
      data: { authorize_url: 'https://acme.myshopify.com/admin' },
    });
    const wrapper = await mountPage();
    await wrapper.find('[data-test="connect-shopify"]').trigger('click');
    expect(aiAgentAPI.connectApp).not.toHaveBeenCalled();
    wrapper
      .findComponent(ShopifyStoreDialog)
      .vm.$emit('confirm', 'acme.myshopify.com');
    await flushPromises();
    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith(
      'shopify',
      'acme.myshopify.com'
    );
    expect(assign).toHaveBeenCalled();
  });

  it('says why an app stopped working and offers to connect it again', async () => {
    const wrapper = await mountPage({
      apps: [
        app('stripe', 'Stripe', {
          status: 'failed',
          error: 'The sign-in expired.',
        }),
      ],
    });
    const row = wrapper.find('[data-test="app-stripe"]');
    expect(row.text()).toContain('The sign-in expired.');
    expect(row.text()).toContain('Connect');
  });

  it('asks before disconnecting', async () => {
    aiAgentAPI.disconnectApp.mockResolvedValue({});
    const wrapper = await mountPage();
    wrapper.findAllComponents(ActionMenu)[0].vm.$emit('select', 'delete');
    await flushPromises();
    expect(aiAgentAPI.disconnectApp).not.toHaveBeenCalled();
    wrapper
      .findAllComponents({ name: 'Dialog' })
      .find(dialog => dialog.props('title') === 'Disconnect Stripe')
      .vm.$emit('confirm');
    await flushPromises();
    expect(aiAgentAPI.disconnectApp).toHaveBeenCalledWith('stripe');
  });

  it('turns a custom connector off, and shows why its last request failed', async () => {
    aiAgentAPI.setConnectorEnabled.mockResolvedValue({
      data: {
        connector: { ...LOYALTY, enabled: false, last_error: 'It timed out.' },
      },
    });
    const wrapper = await mountPage();
    const toggle = wrapper.find('[data-test="connector-3"] [role="switch"]');
    await toggle.trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setConnectorEnabled).toHaveBeenCalledWith(3, false);
    const row = wrapper.find('[data-test="connector-3"]');
    expect(row.find('[role="switch"]').attributes('aria-checked')).toBe(
      'false'
    );
    expect(row.text()).toContain('Last request failed');
  });

  it('shows how a sign-in went and clears it from the URL', async () => {
    query = { app: 'hubspot', result: 'connected', message: 'HubSpot is on.' };
    await mountPage();
    expect(useAlert).toHaveBeenCalledWith('HubSpot is on.');
    expect(replace).toHaveBeenCalledWith({ query: {} });
  });

  it('hands a Shopify sign-in started from an import on to Content', async () => {
    rememberImportSignIn('shopify');
    query = { app: 'shopify', result: 'connected', message: 'Connected.' };
    await mountPage();
    expect(replace).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'ai_agent_content', query })
    );
  });
});
