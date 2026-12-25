import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ConnectorApp from '../pages/ConnectorApp.vue';

withFullI18n();

const replace = vi.fn();
vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query: {}, params: {}, name: 'ai_agent_connector_app' }),
  useRouter: () => ({ replace }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    apps: vi.fn(),
    setAppLookups: vi.fn(),
    testApp: vi.fn(),
    disconnectApp: vi.fn(),
  },
}));

const mountPage = async (status = 'connected') => {
  aiAgentAPI.apps.mockResolvedValue({
    data: {
      apps: [
        {
          provider: 'hubspot',
          name: 'HubSpot',
          status,
          lookups: [
            { key: 'contact', enabled: true },
            { key: 'tickets', enabled: true },
            { key: 'deals', enabled: false },
          ],
        },
      ],
    },
  });
  const wrapper = mount(ConnectorApp, {
    props: { provider: 'hubspot' },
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
const run = async (wrapper, record) => {
  aiAgentAPI.testApp.mockResolvedValue({ data: { record } });
  await wrapper.find('#test-email').setValue(' maya@example.com ');
  await wrapper.find('[data-test="test-lookup"]').trigger('submit');
  await flushPromises();
};

describe('HubSpot connector page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('saves the records Magpie may read', async () => {
    aiAgentAPI.setAppLookups.mockResolvedValue({
      data: { enabled: ['contact', 'tickets', 'deals'] },
    });
    const wrapper = await mountPage();
    const deals = wrapper.find('[data-test="lookup-deals"] [role="switch"]');
    expect(deals.attributes('aria-checked')).toBe('false');
    await deals.trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setAppLookups).toHaveBeenCalledWith('hubspot', [
      'contact',
      'tickets',
      'deals',
    ]);
    expect(
      wrapper
        .find('[data-test="lookup-deals"] [role="switch"]')
        .attributes('aria-checked')
    ).toBe('true');
  });

  it('keeps the switch as it was when saving fails', async () => {
    aiAgentAPI.setAppLookups.mockRejectedValue(new Error('down'));
    const wrapper = await mountPage();
    await wrapper
      .find('[data-test="lookup-deals"] [role="switch"]')
      .trigger('click');
    await flushPromises();
    expect(
      wrapper
        .find('[data-test="lookup-deals"] [role="switch"]')
        .attributes('aria-checked')
    ).toBe('false');
  });

  it('shows the contact found for an email', async () => {
    const wrapper = await mountPage();
    await run(wrapper, {
      name: 'Maya Chen',
      company: null,
      account_owner: 'Sam Ortiz',
    });
    expect(aiAgentAPI.testApp).toHaveBeenCalledWith('hubspot', {
      lookup: 'contact',
      email: 'maya@example.com',
    });
    expect(wrapper.text()).toContain('Account owner');
    expect(wrapper.text()).toContain('Sam Ortiz');
  });

  it('shows a list with a column per field, or says it is empty', async () => {
    const wrapper = await mountPage();
    await run(wrapper, {
      tickets: [
        {
          subject: 'Late parcel',
          status: 'Closed',
          opened: '2026-12-01T10:00:00Z',
          closed: null,
        },
      ],
    });
    expect(wrapper.text()).toContain('Late parcel');
    expect(wrapper.text()).toContain('Dec 1, 2026');
    await run(wrapper, { tickets: [] });
    expect(wrapper.text()).toContain('No records for this customer.');
  });

  it('says when there is no such contact', async () => {
    const wrapper = await mountPage();
    await run(wrapper, null);
    expect(wrapper.text()).toContain('No contact with that email in HubSpot.');
  });

  it('goes back to the list when the app is not connected', async () => {
    await mountPage('failed');
    expect(replace).toHaveBeenCalledWith({ name: 'ai_agent_connectors' });
  });
});
