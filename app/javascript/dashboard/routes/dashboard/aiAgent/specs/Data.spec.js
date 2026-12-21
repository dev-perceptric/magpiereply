import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ContactsAPI from 'dashboard/api/contacts';
import AttributeAPI from 'dashboard/api/attributes';
import Data from '../pages/Data.vue';
import {
  menuSelect,
  optionLabels,
  pickOption,
  selectValue,
} from './menuSelect';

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
vi.mock('dashboard/api/attributes', () => ({ default: { update: vi.fn() } }));

const BUILT_IN = [
  ['name', 'Name', 'contact', 'text'],
  ['email', 'Email', 'contact', 'text'],
  ['city', 'City', 'contact', 'text'],
  ['country', 'Country', 'contact', 'text'],
  ['signed_up', 'Signed up', 'contact', 'date'],
  ['browser_language', 'Browser language', 'conversation', 'text'],
  ['browser', 'Browser', 'conversation', 'text'],
  ['company:name', 'Company', 'company', 'text'],
].map(([key, label, from, type]) => ({
  key,
  label,
  description: `The ${label}`,
  from,
  type,
}));
const CUSTOM = [
  {
    id: 7,
    key: 'custom:plan',
    label: 'Plan',
    description: 'Plan attribute',
    type: 'list',
    object: 'people',
    locked: false,
  },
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

const rows = wrapper => wrapper.findAll('tbody tr[data-field]');
const rowFor = (wrapper, name) =>
  rows(wrapper).find(r => r.find('td .font-medium').text() === name);
const rowNames = wrapper =>
  rows(wrapper).map(r => r.find('td .font-medium').text());
const groupNames = (wrapper, group) =>
  wrapper
    .findAll(`[data-group="${group}"] tbody tr`)
    .map(r => r.find('td .font-medium').text());

const pickContact = async wrapper => {
  vi.useFakeTimers();
  await wrapper.find('input').setValue('ad');
  vi.advanceTimersByTime(300);
  await flushPromises();
  await wrapper.findAll('li button')[0].trigger('click');
  await flushPromises();
  vi.useRealTimers();
};

describe('Data page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = {};
    ContactsAPI.search.mockResolvedValue({
      data: { payload: [{ id: 5, name: 'Ada', email: 'ada@example.com' }] },
    });
  });

  it('groups fields into people, visit and company, custom ones last', async () => {
    const wrapper = await mountPage(DEFAULT_ENABLED, {
      companies_enabled: true,
    });
    expect(groupNames(wrapper, 'people')).toEqual([
      'Name',
      'Email',
      'City',
      'Country',
      'Signed up',
      'Plan',
    ]);
    expect(groupNames(wrapper, 'company')).toEqual(['Company']);
    expect(groupNames(wrapper, 'visit')).toEqual([
      'Browser language',
      'Browser',
    ]);
    expect(rowFor(wrapper, 'Name').find('td').text()).not.toContain('Custom');
    expect(rowFor(wrapper, 'Name').text()).toContain('The Name');
    expect(rowFor(wrapper, 'Plan').text()).toContain('Custom');
    expect(rowFor(wrapper, 'Plan').text()).toContain('Plan attribute');
    expect(
      wrapper
        .find('[data-group="people"]')
        .findAll('th')
        .map(th => th.text())
    ).toEqual(['Name', 'Format', 'Who can set it', 'On']);
    expect(wrapper.text()).not.toContain('What Magpie sees');
  });

  it('hides company fields when companies are off', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('[data-group="company"]').exists()).toBe(false);
  });

  it('shows each format and who can set the value', async () => {
    const wrapper = await mountPage();
    expect(rowFor(wrapper, 'Signed up').text()).toContain('Date');
    expect(rowFor(wrapper, 'Signed up').text()).toContain('MagpieReply');
    expect(rowFor(wrapper, 'Name').text()).toContain('Customer or team');
    expect(rowFor(wrapper, 'Browser').text()).toContain('Their browser');
    expect(rowFor(wrapper, 'Plan').text()).toContain('List');
    const who = menuSelect(rowFor(wrapper, 'Plan'), 'Who can set Plan');
    expect(selectValue(who)).toBe('anyone');
    expect(await optionLabels(who)).toEqual(['Anyone', 'Team and verified']);
  });

  it('locks a custom field through its attribute definition', async () => {
    AttributeAPI.update.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await pickOption(
      menuSelect(rowFor(wrapper, 'Plan'), 'Who can set Plan'),
      'locked'
    );
    await flushPromises();
    expect(AttributeAPI.update).toHaveBeenCalledWith(7, {
      custom_attribute_definition: { widget_locked: true },
    });
    expect(
      selectValue(menuSelect(rowFor(wrapper, 'Plan'), 'Who can set Plan'))
    ).toBe('locked');
  });

  it('shows why a lock was not saved', async () => {
    AttributeAPI.update.mockRejectedValue({
      response: { data: { message: 'Not allowed' } },
    });
    const wrapper = await mountPage();
    await pickOption(
      menuSelect(rowFor(wrapper, 'Plan'), 'Who can set Plan'),
      'locked'
    );
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toBe('Not allowed');
    expect(
      selectValue(menuSelect(rowFor(wrapper, 'Plan'), 'Who can set Plan'))
    ).toBe('anyone');
  });

  it('searches and filters the fields', async () => {
    const wrapper = await mountPage();
    await wrapper.find('input[type="search"]').setValue('brow');
    expect(rowNames(wrapper)).toEqual(['Browser language', 'Browser']);
    await wrapper.find('input[type="search"]').setValue('');
    await pickOption(menuSelect(wrapper, 'Show fields'), 'off');
    expect(rowNames(wrapper)).toEqual(['Signed up', 'Plan', 'Browser']);
    await wrapper.find('input[type="search"]').setValue('zzz');
    expect(wrapper.text()).toContain('No fields match your search.');
  });

  it('shows how many fields are in use', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain('5 of 30 on');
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
    expect(wrapper.text()).toContain('30 of 30 on');
    expect(off.element.disabled).toBe(true);
    expect(off.element.closest('[title]').title).toBe(
      'Magpie reads 30 fields at most.'
    );
    expect(on.element.disabled).toBe(false);
  });

  it('the Tests tab shows what Magpie reads for a contact', async () => {
    query = { tab: 'tests' };
    aiAgentAPI.previewCustomer.mockResolvedValue({
      data: {
        facts: [],
        values: {
          name: 'Ada',
          email: null,
          city: 'Berlin',
          country: null,
          browser_language: null,
        },
      },
    });
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain(
      'Pick a contact to see what Magpie reads for them.'
    );
    await pickContact(wrapper);
    expect(aiAgentAPI.previewCustomer).toHaveBeenCalledWith(5, true);
    const status = key => wrapper.find(`[data-read="${key}"]`).text();
    expect(status('name')).toContain('Ada');
    expect(status('name')).toContain('Sent');
    expect(status('email')).toContain('Empty');
    expect(status('browser_language')).toContain('Read in each chat');
    expect(status('custom:plan')).toContain('Off');
    expect(wrapper.find('[data-summary="sent"]').text()).toBe('2 sent');
    expect(wrapper.find('[data-summary="off"]').text()).toBe('3 off');
    expect(wrapper.text()).toContain('Magpie treats them as signed in.');
  });

  it('marks what a visitor could type when they are not verified', async () => {
    query = { tab: 'tests' };
    aiAgentAPI.previewCustomer.mockResolvedValue({
      data: {
        facts: [],
        values: { name: 'Ada', signed_up: '2024-01-02 (2 months ago)' },
      },
    });
    const wrapper = await mountPage(['name', 'signed_up']);
    await pickContact(wrapper);
    await pickOption(menuSelect(wrapper, 'Identity check'), 'not_verified');
    const status = key => wrapper.find(`[data-read="${key}"]`).text();
    expect(status('name')).toContain('Visitor could change it');
    expect(status('signed_up')).toContain('Sent');
    expect(wrapper.text()).toContain("Magpie knows they aren't signed in");
  });

  it('shows why the Tests tab could not read the contact', async () => {
    query = { tab: 'tests' };
    aiAgentAPI.previewCustomer.mockRejectedValue({
      response: { data: { error: 'Contact not found.' } },
    });
    const wrapper = await mountPage();
    await pickContact(wrapper);
    expect(wrapper.find('[role="alert"]').text()).toBe('Contact not found.');
  });

  it('ignores enabled keys that no longer exist', async () => {
    const wrapper = await mountPage([...DEFAULT_ENABLED, 'custom:gone']);
    expect(wrapper.text()).toContain('5 of 30 on');
    await rowFor(wrapper, 'Plan')
      .find('button[role="switch"]')
      .trigger('click');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'customer_data',
      { enabled: [...DEFAULT_ENABLED, 'custom:plan'] },
      expect.anything()
    );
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
