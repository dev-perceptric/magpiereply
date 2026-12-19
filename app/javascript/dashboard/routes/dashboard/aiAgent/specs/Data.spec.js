import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ContactsAPI from 'dashboard/api/contacts';
import Data from '../pages/Data.vue';

withFullI18n();

const replace = vi.fn();
let query = {};

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query }),
  useRouter: () => ({ replace }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    previewCustomer: vi.fn(),
    apps: vi.fn(),
    addImport: vi.fn(),
  },
}));
vi.mock('dashboard/api/contacts', () => ({ default: { search: vi.fn() } }));

const BUILT_IN = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['city', 'City'],
  ['country', 'Country'],
  ['browser_language', 'Browser language'],
  ['browser', 'Browser'],
].map(([key, label]) => ({ key, label, description: `The ${label}` }));
const CUSTOM = [
  { key: 'custom:plan', label: 'Plan', description: 'Plan attribute' },
];
const DEFAULT_ENABLED = [
  'name',
  'email',
  'city',
  'country',
  'browser_language',
];

const reply = (enabled, extras = {}) => ({
  data: {
    draft: { value: { enabled, labels: {} }, updated_at: 't1' },
    live: { value: { enabled, labels: {} }, updated_at: 't0' },
    unpublished: false,
    fields: BUILT_IN,
    custom_fields: CUSTOM,
    ...extras,
  },
});

const mountPage = async (enabled = DEFAULT_ENABLED, extras = {}) => {
  aiAgentAPI.trainSection.mockResolvedValue(reply(enabled, extras));
  aiAgentAPI.updateTrainSection.mockImplementation(async (s, value) =>
    reply(value.enabled)
  );
  aiAgentAPI.apps.mockResolvedValue({ data: { payload: [] } });
  const wrapper = mount(Data, {
    attachTo: document.body,
    global: {
      provide: {
        aiAgent: {
          published: ref(0),
          reloadNeeds: vi.fn(),
          onBeforePublish: () => () => {},
        },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const rows = wrapper => wrapper.findAll('tbody tr');
const rowFor = (wrapper, name) =>
  rows(wrapper).find(r => r.find('td .font-medium').text() === name);
const rowNames = wrapper =>
  rows(wrapper).map(r => r.find('td .font-medium').text());

describe('Data page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = {};
    ContactsAPI.search.mockResolvedValue({
      data: { payload: [{ id: 5, name: 'Ada', email: 'ada@example.com' }] },
    });
  });

  it('lists built-in fields first, then custom attributes', async () => {
    const wrapper = await mountPage();
    expect(rowNames(wrapper).slice(0, 2)).toEqual(['Name', 'Email']);
    expect(rowNames(wrapper).at(-1)).toBe('Plan');
    expect(rowFor(wrapper, 'Name').text()).not.toContain('Custom');
    expect(rowFor(wrapper, 'Name').text()).not.toContain('The Name');
    expect(rowFor(wrapper, 'Plan').text()).toContain('Custom');
    expect(rowFor(wrapper, 'Plan').text()).toContain('Plan attribute');
    expect(wrapper.text()).not.toContain('Built in');
    expect(wrapper.findAll('th').map(th => th.text())).toEqual([
      'Name',
      'Use for Magpie',
    ]);
    expect(wrapper.findAll('h2').map(h2 => h2.text())).toContain(
      'What Magpie sees'
    );
  });

  it('shows how many fields are in use', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain('5 of 30 in use');
  });

  it('switching a field on saves the enabled list in order', async () => {
    const wrapper = await mountPage();
    await rowFor(wrapper, 'Plan')
      .find('button[role="switch"]')
      .trigger('click');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'customer_data',
      { enabled: [...DEFAULT_ENABLED, 'custom:plan'] },
      expect.anything()
    );
  });

  it('switching a field off removes it from the list', async () => {
    const wrapper = await mountPage();
    await rowFor(wrapper, 'City')
      .find('button[role="switch"]')
      .trigger('click');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'customer_data',
      { enabled: ['name', 'email', 'country', 'browser_language'] },
      expect.anything()
    );
  });

  it('disables more switches at 30', async () => {
    const many = Array.from({ length: 30 }, (_, i) => `custom:f${i}`);
    const custom = many.map(key => ({ key, label: key, description: '' }));
    const wrapper = await mountPage(many, {
      fields: BUILT_IN,
      custom_fields: custom,
    });
    const off = rowFor(wrapper, 'Name').find('button[role="switch"]');
    const on = rowFor(wrapper, 'custom:f0').find('button[role="switch"]');
    expect(wrapper.text()).toContain('30 of 30 in use');
    expect(off.element.disabled).toBe(true);
    expect(off.element.closest('[title]').title).toBe(
      'Magpie reads 30 fields at most.'
    );
    expect(on.element.disabled).toBe(false);
  });

  it('shows the facts for the picked contact', async () => {
    aiAgentAPI.previewCustomer.mockResolvedValue({
      data: {
        facts: [
          { label: 'Name', value: 'Ada' },
          { label: 'Country', value: 'Canada' },
        ],
      },
    });
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('Pick a contact to see');
    vi.useFakeTimers();
    await wrapper.find('input').setValue('ad');
    vi.advanceTimersByTime(300);
    await flushPromises();
    await wrapper.findAll('li button')[0].trigger('click');
    await flushPromises();
    vi.useRealTimers();
    expect(aiAgentAPI.previewCustomer).toHaveBeenCalledWith(5, true);
    expect(wrapper.text()).toContain('Country');
    expect(wrapper.text()).toContain('Canada');
  });

  it('reloads the preview only after the toggle is saved', async () => {
    aiAgentAPI.previewCustomer.mockResolvedValue({
      data: { facts: [{ label: 'Name', value: 'Ada' }] },
    });
    const wrapper = await mountPage();
    vi.useFakeTimers();
    await wrapper.find('input').setValue('ad');
    vi.advanceTimersByTime(300);
    await flushPromises();
    await wrapper.findAll('li button')[0].trigger('click');
    await flushPromises();
    vi.useRealTimers();
    aiAgentAPI.previewCustomer.mockClear();

    let finish;
    aiAgentAPI.updateTrainSection.mockImplementation(
      (s, value) =>
        new Promise(resolve => {
          finish = () => resolve(reply(value.enabled));
        })
    );
    await rowFor(wrapper, 'Plan')
      .find('button[role="switch"]')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.previewCustomer).not.toHaveBeenCalled();
    finish();
    await flushPromises();
    expect(aiAgentAPI.previewCustomer).toHaveBeenCalledWith(5, true);
  });

  it('ignores enabled keys that no longer exist', async () => {
    const wrapper = await mountPage([...DEFAULT_ENABLED, 'custom:gone']);
    expect(wrapper.text()).toContain('5 of 30 in use');
    await rowFor(wrapper, 'Plan')
      .find('button[role="switch"]')
      .trigger('click');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'customer_data',
      { enabled: [...DEFAULT_ENABLED, 'custom:plan'] },
      expect.anything()
    );
  });

  it('marks browser fields as shown in real chats', async () => {
    const wrapper = await mountPage([...DEFAULT_ENABLED, 'browser']);
    aiAgentAPI.previewCustomer.mockResolvedValue({
      data: { facts: [{ label: 'Name', value: 'Ada' }] },
    });
    expect(wrapper.text()).toContain('Shows in real chats');
  });

  it('keeps the connectors tab in the URL', async () => {
    const wrapper = await mountPage();
    await wrapper
      .findAll('button')
      .find(b => b.text() === 'Data connectors')
      .trigger('click');
    expect(replace).toHaveBeenCalledWith({
      query: { tab: 'connectors' },
    });
  });

  it('opens on the connectors tab from the URL', async () => {
    query = { tab: 'connectors' };
    const wrapper = await mountPage();
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Let Magpie look things up');
  });

  it("shows how Stripe's sign-in went on the connectors tab", async () => {
    query = {
      tab: 'connectors',
      app: 'stripe',
      result: 'connected',
      message: 'Stripe is connected.',
    };
    await mountPage();
    expect(useAlert).toHaveBeenCalledWith('Stripe is connected.');
    expect(replace).toHaveBeenCalledWith({ query: { tab: 'connectors' } });
  });

  it('connecting Shopify here does not create an import', async () => {
    sessionStorage.clear();
    query = {
      tab: 'connectors',
      app: 'shopify',
      result: 'connected',
      message: 'Shopify is connected.',
    };
    await mountPage();
    expect(useAlert).toHaveBeenCalledWith('Shopify is connected.');
    expect(aiAgentAPI.addImport).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalledWith(
      expect.objectContaining({ name: 'ai_agent_content' })
    );
  });
});
