import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import MenuSelect from '../components/MenuSelect.vue';
import Connector from '../pages/Connector.vue';

withFullI18n();

const push = vi.fn();
let leave;
vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query: {}, params: {}, name: 'ai_agent_connector' }),
  useRouter: () => ({ push }),
  onBeforeRouteLeave: guard => {
    leave = guard;
  },
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    connectors: vi.fn(),
    createConnector: vi.fn(),
    updateConnector: vi.fn(),
    removeConnector: vi.fn(),
    testConnector: vi.fn(),
  },
}));

const URL = 'https://api.example.com/loyalty?email={{verified_email}}';
const SAVED = {
  id: 3,
  name: 'Loyalty points',
  purpose: 'Balance and tier',
  method: 'GET',
  url: URL,
  inputs: [],
  body: null,
  done_message: null,
  approver_team_id: null,
  auth: { kind: 'bearer', header: null, saved: true },
  fields: ['points'],
  email_field: 'email',
  enabled: true,
  last_error: null,
};
const ANSWER = [
  { path: 'email', sample: 'maya@…', sensitive: false, matches_email: true },
  { path: 'points', sample: '1240', sensitive: false, matches_email: false },
  { path: 'api_key', sample: '•••', sensitive: true, matches_email: false },
];

const mountPage = async (props = {}) => {
  aiAgentAPI.connectors.mockResolvedValue({
    data: { connectors: [SAVED], teams: [{ id: 7, name: 'Billing' }] },
  });
  const wrapper = mount(Connector, {
    props,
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
const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text() === text);
const runTest = async (wrapper, fields = ANSWER) => {
  aiAgentAPI.testConnector.mockResolvedValue({ data: { fields } });
  await wrapper.find('#test-email').setValue('maya@example.com');
  await wrapper.find('[data-test="test-connector"]').trigger('submit');
  await flushPromises();
};
const isOn = (wrapper, path) =>
  wrapper
    .find(`[data-test="field-${path}"] [role="switch"]`)
    .attributes('aria-checked') === 'true';

describe('Custom connector page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('saves a new connector once it is named, tested and has a field', async () => {
    aiAgentAPI.createConnector.mockResolvedValue({
      data: { connector: SAVED },
    });
    const wrapper = await mountPage();
    await wrapper.find('#connector-name').setValue('Loyalty points');
    expect(wrapper.find('[data-test="missing"]').text()).toBe(
      'Purpose missing'
    );
    await wrapper.find('#connector-purpose').setValue('Balance and tier');
    await wrapper.find('#connector-address').setValue(URL);
    expect(
      button(wrapper, 'Save connector').attributes('disabled')
    ).toBeDefined();

    await runTest(wrapper);
    // Values nobody should read out start hidden, and the email check picks itself.
    expect(isOn(wrapper, 'points')).toBe(true);
    expect(isOn(wrapper, 'api_key')).toBe(false);

    await button(wrapper, 'Save connector').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.createConnector).toHaveBeenCalledWith({
      name: 'Loyalty points',
      purpose: 'Balance and tier',
      method: 'GET',
      url: URL,
      auth: { kind: 'none' },
      inputs: [],
      fields: ['email', 'points'],
      email_field: 'email',
      enabled: true,
    });
    expect(push).toHaveBeenCalledWith({ name: 'ai_agent_connectors' });
  });

  it('keeps the saved key and picks when it is edited and tested again', async () => {
    aiAgentAPI.updateConnector.mockResolvedValue({
      data: { connector: SAVED },
    });
    const wrapper = await mountPage({ connectorId: '3' });
    expect(wrapper.find('#connector-key').element.value).toBe('');
    await runTest(wrapper);
    expect(aiAgentAPI.testConnector).toHaveBeenCalledWith({
      id: 3,
      url: URL,
      auth: { kind: 'bearer' },
      inputs: [],
      values: {},
      email: 'maya@example.com',
    });
    expect(isOn(wrapper, 'email')).toBe(false);

    await wrapper.find('#connector-name').setValue('Points');
    await button(wrapper, 'Save connector').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateConnector).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ name: 'Points', auth: { kind: 'bearer' } })
    );
  });

  it('asks for each detail in the address, and needs the email check then', async () => {
    aiAgentAPI.createConnector.mockResolvedValue({
      data: { connector: SAVED },
    });
    const wrapper = await mountPage();
    const missing = () => wrapper.find('[data-test="missing"]').text();
    await wrapper.find('#connector-name').setValue('Order status');
    await wrapper.find('#connector-purpose').setValue('Where an order is');
    await wrapper
      .find('#connector-address')
      .setValue('https://api.example.com/orders/{{order_number}}');
    expect(missing()).toBe('A detail has no description');
    await wrapper
      .find('[data-test="input-order_number"] input')
      .setValue('the order number');

    await wrapper.find('#example-order_number').setValue('A-1');
    await runTest(wrapper, [ANSWER[1]]);
    expect(missing()).toBe("Pick the field with the customer's email");
    await runTest(wrapper);
    await button(wrapper, 'Save connector').trigger('click');
    await flushPromises();

    const inputs = [
      { name: 'order_number', kind: 'text', ask: 'the order number' },
    ];
    expect(aiAgentAPI.testConnector).toHaveBeenCalledWith(
      expect.objectContaining({ inputs, values: { order_number: 'A-1' } })
    );
    expect(aiAgentAPI.createConnector).toHaveBeenCalledWith(
      expect.objectContaining({ inputs, email_field: 'email' })
    );
  });

  it('saves a change with its message and approvers, and never tests it', async () => {
    aiAgentAPI.createConnector.mockResolvedValue({
      data: { connector: SAVED },
    });
    const wrapper = await mountPage();
    const menu = name =>
      wrapper
        .findAllComponents(MenuSelect)
        .find(item => item.props('name') === name);
    menu('method').vm.$emit('update:modelValue', 'POST');
    await flushPromises();
    expect(wrapper.find('[data-test="test-connector"]').exists()).toBe(false);

    await wrapper.find('#connector-name').setValue('Skip a box');
    await wrapper.find('#connector-purpose').setValue('Skipping a delivery');
    await wrapper
      .find('#connector-address')
      .setValue('https://api.example.com/skip');
    await wrapper.find('#connector-body').setValue('{ "box": "{{box}}" }');
    await wrapper
      .find('[data-test="input-box"] input')
      .setValue('the box number');
    expect(wrapper.find('[data-test="missing"]').text()).toBe(
      'Message for the customer missing'
    );
    await wrapper.find('#connector-done').setValue('Skipped.');
    menu('approver').vm.$emit('update:modelValue', 7);
    await flushPromises();
    await button(wrapper, 'Save connector').trigger('click');
    await flushPromises();

    expect(aiAgentAPI.createConnector).toHaveBeenCalledWith({
      name: 'Skip a box',
      purpose: 'Skipping a delivery',
      method: 'POST',
      url: 'https://api.example.com/skip',
      auth: { kind: 'none' },
      inputs: [{ name: 'box', kind: 'text', ask: 'the box number' }],
      enabled: true,
      body: '{ "box": "{{box}}" }',
      done_message: 'Skipped.',
      approver_team_id: 7,
    });
  });

  it('shows why a test failed', async () => {
    aiAgentAPI.testConnector.mockRejectedValue({
      response: { data: { error: 'The API refused the key (401).' } },
    });
    const wrapper = await mountPage({ connectorId: '3' });
    await wrapper.find('#test-email').setValue('maya@example.com');
    await wrapper.find('[data-test="test-connector"]').trigger('submit');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'The API refused the key (401).'
    );
  });

  it('stays on the page with the reason when saving fails', async () => {
    aiAgentAPI.updateConnector.mockRejectedValue({
      response: { data: { error: 'Enter the key again.' } },
    });
    const wrapper = await mountPage({ connectorId: '3' });
    await wrapper.find('#connector-name').setValue('Points');
    await button(wrapper, 'Save connector').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Enter the key again.');
    expect(push).not.toHaveBeenCalled();
  });

  it('asks before leaving with changes, and not without', async () => {
    const wrapper = await mountPage({ connectorId: '3' });
    expect(leave()).toBe(true);
    await wrapper.find('#connector-name').setValue('Points');
    expect(leave()).toBeInstanceOf(Promise);
  });

  it('deletes after asking', async () => {
    aiAgentAPI.removeConnector.mockResolvedValue({});
    const wrapper = await mountPage({ connectorId: '3' });
    wrapper
      .findAllComponents({ name: 'Dialog' })
      .find(dialog => dialog.props('title') === 'Delete connector')
      .vm.$emit('confirm');
    await flushPromises();
    expect(aiAgentAPI.removeConnector).toHaveBeenCalledWith(3);
    expect(leave()).toBe(true);
  });

  it('goes back to the list for a connector that is gone', async () => {
    await mountPage({ connectorId: '99' });
    expect(push).toHaveBeenCalledWith({ name: 'ai_agent_connectors' });
  });
});
