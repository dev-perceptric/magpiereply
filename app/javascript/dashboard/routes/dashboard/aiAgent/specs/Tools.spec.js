import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Tools from '../pages/Tools.vue';
import ItemStats from '../components/ItemStats.vue';
import { TOOLS } from '../constants/tools';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    itemStats: vi.fn(),
    apps: vi.fn(),
  },
}));

const TOOLS_SECTION = { consequential: ['propose_refund'] };
const PROCEDURES = {
  items: [
    {
      id: 'p1',
      title: 'Refund flow',
      when: 'Customer wants money back',
      enabled: true,
      steps: [{ id: 's1', kind: 'tool', text: 'Refund', tool: 'stripe' }],
    },
    {
      id: 'p2',
      title: 'Off flow',
      when: 'x',
      enabled: false,
      steps: [{ id: 's2', kind: 'tool', text: 'Refund', tool: 'stripe' }],
    },
  ],
};
const reply = value => ({
  data: {
    draft: { value, updated_at: 't1' },
    live: { value, updated_at: 't0' },
    unpublished: false,
  },
});

const mountPage = async ({ connected = [] } = {}) => {
  aiAgentAPI.apps.mockResolvedValue({
    data: {
      apps: ['stripe', 'shopify', 'linear'].map(provider => ({
        provider,
        status: connected.includes(provider) ? 'connected' : 'not_connected',
      })),
    },
  });
  const values = { tools: TOOLS_SECTION, procedures: PROCEDURES };
  aiAgentAPI.trainSection.mockImplementation(async s => reply(values[s]));
  aiAgentAPI.updateTrainSection.mockImplementation(async (s, v) => reply(v));
  aiAgentAPI.itemStats.mockResolvedValue({
    data: {
      items: { propose_refund: { used: 4, solved: 50, handed_off: 25 } },
    },
  });
  const wrapper = mount(Tools, {
    attachTo: document.body,
    global: {
      stubs: { 'router-link': { template: '<a><slot /></a>' } },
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

const card = (wrapper, name) => wrapper.find(`[data-test="tool-${name}"]`);

describe('Tools page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists app tools, then built-in tools, each in agent order', async () => {
    const wrapper = await mountPage();
    const ids = wrapper
      .findAll('[data-test^="tool-"]')
      .map(c => c.attributes('data-test').replace('tool-', ''));
    expect(ids).toEqual([
      ...TOOLS.filter(tool => tool.source === 'app').map(tool => tool.name),
      ...TOOLS.filter(tool => tool.source === 'built_in').map(
        tool => tool.name
      ),
    ]);
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual([
      'Apps 4',
      'Built in 3',
    ]);
  });

  it('shows the real logo for app tools', async () => {
    const wrapper = await mountPage();
    expect(
      card(wrapper, 'propose_refund').find('img[data-logo="stripe"]').exists()
    ).toBe(true);
    expect(card(wrapper, 'start_procedure').find('img').exists()).toBe(false);
  });

  it('offers Connect only for apps that are not signed in', async () => {
    const wrapper = await mountPage({ connected: ['stripe'] });
    expect(card(wrapper, 'propose_refund').text()).not.toContain(
      'Connect Stripe'
    );
    expect(card(wrapper, 'shopify_orders').text()).toContain('Connect Shopify');
  });

  it('shows Refunds switched on', async () => {
    const wrapper = await mountPage();
    const sw = card(wrapper, 'propose_refund').find('button[role="switch"]');
    expect(sw.attributes('aria-checked')).toBe('true');
    expect(
      card(wrapper, 'shopify_orders')
        .find('button[role="switch"]')
        .attributes('aria-checked')
    ).toBe('false');
  });

  it('saves Shopify orders as consequential', async () => {
    const wrapper = await mountPage();
    await card(wrapper, 'shopify_orders')
      .find('button[role="switch"]')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'tools',
      { consequential: ['propose_refund', 'shopify_orders'] },
      't1'
    );
  });

  it('saves an empty list when Refunds is turned off', async () => {
    const wrapper = await mountPage();
    await card(wrapper, 'propose_refund')
      .find('button[role="switch"]')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'tools',
      { consequential: [] },
      't1'
    );
  });

  it('disables the hand-off switch and explains why', async () => {
    const wrapper = await mountPage();
    const hand = card(wrapper, 'transfer_to_human');
    expect(hand.find('button[role="switch"]').attributes('disabled')).toBe('');
    expect(hand.find('[aria-label*="always reach someone"]').exists()).toBe(
      true
    );
  });

  it('lists enabled procedures that use the tool', async () => {
    const wrapper = await mountPage();
    ['list_recent_charges', 'propose_refund'].forEach(name => {
      expect(card(wrapper, name).text()).toContain('Refund flow');
      expect(card(wrapper, name).text()).not.toContain('Off flow');
    });
    expect(card(wrapper, 'shopify_orders').text()).not.toContain('Refund flow');
    expect(card(wrapper, 'start_procedure').text()).toContain(
      'Chats where a procedure applies'
    );
  });

  it('shows the app link and passes stats to ItemStats', async () => {
    const wrapper = await mountPage();
    expect(card(wrapper, 'propose_refund').text()).toContain('Connect Stripe');
    const stats = card(wrapper, 'propose_refund').findComponent(ItemStats);
    expect(stats.props('stat')).toEqual({
      used: 4,
      solved: 50,
      handed_off: 25,
    });
  });
});
