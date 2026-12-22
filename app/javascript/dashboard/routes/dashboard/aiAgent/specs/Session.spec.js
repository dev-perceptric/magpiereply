import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Session from '../pages/Session.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { session: vi.fn() } }));

// Built from parts so the no-script-url lint rule doesn't read the test data as code.
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const LONG_RESULT = { orders: 'x'.repeat(3000) };

const fullTurn = (over = {}) => ({
  id: 7,
  run_id: 3,
  conversation_id: 42,
  inbox_id: 2,
  created_at: '2026-12-19T10:00:00.000000Z',
  channel: 'chat',
  engine: 'parlant',
  mode: 'auto',
  outcome: 'replied',
  handoff: false,
  labels: ['refund'],
  cost_usd: '0.01250',
  tokens_in: 1200,
  tokens_out: 300,
  seconds: 2.5,
  reply: 'Your refund is on its way.',
  customer_message: 'Where is my refund?',
  matched: [
    {
      id: 'pol_1',
      title: 'Refunds within 30 days',
      kind: 'policy',
      method: 'quick',
      selected: true,
      rationale: 'The customer asked about a refund.',
    },
    {
      id: null,
      title: 'Be kind',
      kind: 'core',
      method: 'model',
      selected: true,
      rationale: null,
    },
    {
      id: 'proc_9',
      title: 'Change an address',
      kind: 'procedure',
      method: 'code',
      selected: false,
      rationale: 'No address came up.',
    },
  ],
  tools: [
    {
      name: 'shopify_orders',
      arguments: { email: 'sam@example.com' },
      result: LONG_RESULT,
      refused: false,
      truncated: true,
    },
    { name: 'stripe_refund', arguments: {}, result: null, refused: true },
  ],
  sources: [
    { id: 's1', title: 'Refund policy', url: 'https://help.example.com/r' },
  ],
  check: { passed: false, unsupported: ['It arrives tomorrow.'] },
  usage: [
    {
      model: 'claude-haiku',
      input_tokens: 1000,
      cached_input_tokens: 200,
      output_tokens: 300,
      cost_usd: '0.01250',
    },
  ],
  ...over,
});

const skippedTurn = over =>
  fullTurn({
    engine: 'none',
    outcome: 'monthly_limit',
    labels: [],
    cost_usd: '0.00000',
    tokens_in: 0,
    tokens_out: 0,
    seconds: null,
    reply: null,
    matched: [],
    tools: [],
    sources: [],
    check: null,
    usage: [],
    ...over,
  });

const mountPage = async (data, hash = '') => {
  aiAgentAPI.session.mockResolvedValue({ data });
  const stub = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/accounts/:accountId/sessions/:conversationId',
        name: 'ai_agent_session',
        component: Session,
      },
      { path: '/sessions', name: 'ai_agent_sessions', component: stub },
      { path: '/guidance', name: 'ai_agent_guidance', component: stub },
      { path: '/observations', name: 'ai_agent_observations', component: stub },
      { path: '/escalation', name: 'ai_agent_escalation', component: stub },
      {
        path: '/procedures/:procedureId',
        name: 'ai_agent_procedure',
        component: stub,
      },
    ],
  });
  router.push(`/accounts/5/sessions/42${hash}`);
  await router.isReady();
  const wrapper = mount(Session, {
    attachTo: document.body,
    global: { plugins: [router] },
  });
  await flushPromises();
  return { wrapper, router };
};

describe('Session turn view', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders every section from a full turn', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn()],
    });
    expect(aiAgentAPI.session).toHaveBeenCalledWith('42');
    expect(wrapper.text()).toContain('Conversation #42');
    const inbox = wrapper.find('[data-test="inbox-link"]');
    expect(inbox.attributes('href')).toBe('/app/accounts/5/conversations/42');

    const card = wrapper.find('[data-test="turn"]');
    expect(card.text()).toContain('Replied');
    expect(card.text()).toContain('Rules engine');
    expect(card.text()).toContain('$0.0125');
    expect(card.text()).toContain('1,200 tokens in, 300 tokens out');
    expect(card.text()).toContain('Where is my refund?');
    expect(card.text()).toContain('Your refund is on its way.');

    const used = card.find('[data-test="rules-used"]');
    expect(used.text()).toContain('Refunds within 30 days');
    expect(used.text()).toContain('Quick match');
    expect(used.text()).toContain('The customer asked about a refund.');
    expect(used.text()).toContain('Be kind');
    expect(used.find('.i-lucide-zap').exists()).toBe(true);

    const tools = card.find('[data-test="tools"]');
    expect(tools.text()).toContain('shopify_orders');
    expect(tools.text()).toContain('Refused');

    const sources = card.find('[data-test="sources"]');
    expect(sources.find('a').attributes('href')).toBe(
      'https://help.example.com/r'
    );
    expect(sources.text()).toContain('Refund policy');

    const check = card.find('[data-test="check"]');
    expect(check.text()).toContain('Failed');
    expect(check.text()).toContain('It arrives tomorrow.');
    expect(check.find('.i-lucide-circle-alert').exists()).toBe(true);

    expect(card.find('[data-test="labels"]').text()).toContain('refund');

    const usage = card.find('[data-test="usage"]');
    expect(usage.text()).toContain('claude-haiku');
    expect(usage.text()).toContain('$0.0125');
    expect(usage.text()).toContain('1,200 tokens in, 300 tokens out');
  });

  it('shows only time, outcome, message and labels for a turn that skipped the brain', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [skippedTurn({ labels: ['needs-human'] })],
    });
    const card = wrapper.find('[data-test="turn"]');
    expect(card.find('[data-test="turn-time"]').exists()).toBe(true);
    expect(card.text()).toContain('Monthly limit reached');
    expect(card.text()).toContain('Where is my refund?');
    expect(card.find('[data-test="labels"]').text()).toContain('needs-human');
    [
      'cost',
      'engine',
      'reply',
      'rules-used',
      'rules-unused',
      'tools',
      'sources',
      'check',
      'usage',
    ].forEach(section =>
      expect(card.find(`[data-test="${section}"]`).exists()).toBe(false)
    );
  });

  it('lists unselected rules under "Checked, not used"', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn()],
    });
    const unused = wrapper.find('[data-test="rules-unused"]');
    expect(unused.text()).toContain('Checked, not used');
    expect(unused.text()).toContain('Change an address');
    expect(unused.text()).toContain('Code check');
    expect(unused.text()).toContain('No address came up.');
    expect(unused.text()).not.toContain('Refunds within 30 days');
    const link = unused.find('a');
    expect(link.attributes('href')).toBe('/procedures/proc_9');
  });

  it('keeps a long tool result collapsed until opened', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn()],
    });
    const tool = wrapper.find('[data-test="tool"]');
    expect(tool.find('[data-test="tool-details"]').exists()).toBe(false);
    expect(tool.text()).not.toContain('x'.repeat(50));
    const toggle = tool.find('[data-test="tool-toggle"]');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    await toggle.trigger('click');
    const details = tool.find('[data-test="tool-details"]');
    expect(details.exists()).toBe(true);
    expect(details.text()).toContain('sam@example.com');
    expect(details.text()).toContain('x'.repeat(50));
    expect(details.text()).toContain('only the start was saved');
    expect(toggle.attributes('aria-expanded')).toBe('true');
  });

  it('links a policy to the Policies page and keeps core rules as text', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn()],
    });
    const used = wrapper.find('[data-test="rules-used"]');
    const links = used.findAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].text()).toContain('Refunds within 30 days');
    expect(links[0].attributes('href')).toBe('/guidance');
    expect(used.text()).toContain('Be kind');
  });

  it('shows the hand-off note when Magpie passed the chat on', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn({ reply: null, handoff: true, outcome: 'handed_off' })],
    });
    const card = wrapper.find('[data-test="turn"]');
    expect(card.find('[data-test="reply"]').text()).toContain(
      'Magpie passed this chat to your team.'
    );
    expect(card.find('.i-lucide-user-round').exists()).toBe(true);
  });

  it.each(['conversation_cap', 'monthly_limit', 'budget_stop'])(
    'says a spending limit was reached for a %s hand-off',
    async outcome => {
      const turn =
        outcome === 'budget_stop'
          ? fullTurn({ reply: null, handoff: true, outcome })
          : skippedTurn({ handoff: true, outcome, labels: ['needs-human'] });
      const { wrapper } = await mountPage({
        conversation_id: 42,
        turns: [turn],
      });
      const reply = wrapper.find('[data-test="reply"]');
      expect(reply.text()).toContain(
        'Magpie reached a spending limit and passed this chat to your team.'
      );
    }
  );

  it('shows a failed turn with what went wrong', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [
        skippedTurn({
          outcome: 'failed',
          reply: 'brain turn failed with 502',
        }),
      ],
    });
    expect(wrapper.text()).toContain('Failed');
    const failure = wrapper.find('[data-test="failure"]');
    expect(failure.text()).toContain('What went wrong');
    expect(failure.text()).toContain('no reply went out');
    expect(failure.text()).toContain('brain turn failed with 502');
    expect(wrapper.find('[data-test="reply"]').exists()).toBe(false);
  });

  it('renders a javascript: source as plain text', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [
        fullTurn({
          sources: [
            { id: 's1', title: 'Sneaky', url: SCRIPT_URL },
            { id: 's2', title: 'Broken', url: 'not a url' },
          ],
        }),
      ],
    });
    const sources = wrapper.find('[data-test="sources"]');
    expect(sources.text()).toContain('Sneaky');
    expect(sources.text()).toContain('Broken');
    expect(sources.find('a').exists()).toBe(false);
    expect(sources.find('[href]').exists()).toBe(false);
  });

  it('shows a failed check with no lines and no empty list', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn({ check: { passed: false, unsupported: [] } })],
    });
    const check = wrapper.find('[data-test="check"]');
    expect(check.text()).toContain('Failed');
    expect(check.text()).not.toContain("These lines aren't backed");
    expect(check.find('ul').exists()).toBe(false);
  });

  it('notes when older turns are left out', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      truncated: true,
      turns: [fullTurn(), fullTurn({ id: 8 })],
    });
    expect(wrapper.find('[data-test="truncated"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-test="turn"]')).toHaveLength(2);
  });

  it('accepts money as strings', async () => {
    const { wrapper } = await mountPage({
      conversation_id: 42,
      turns: [fullTurn({ cost_usd: '0.5' })],
    });
    expect(wrapper.find('[data-test="cost"]').text()).toContain('$0.50');
  });

  it('shows the empty note when the conversation has no turns', async () => {
    aiAgentAPI.session.mockRejectedValue({ response: { status: 404 } });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/accounts/:accountId/sessions/:conversationId',
          name: 'ai_agent_session',
          component: Session,
        },
        {
          path: '/sessions',
          name: 'ai_agent_sessions',
          component: { template: '<div />' },
        },
      ],
    });
    router.push('/accounts/5/sessions/42');
    await router.isReady();
    const wrapper = mount(Session, {
      attachTo: document.body,
      global: { plugins: [router] },
    });
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("hasn't worked on this conversation");
  });

  it('shows an error when loading fails', async () => {
    aiAgentAPI.session.mockRejectedValue(new Error('boom'));
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/accounts/:accountId/sessions/:conversationId',
          name: 'ai_agent_session',
          component: Session,
        },
        {
          path: '/sessions',
          name: 'ai_agent_sessions',
          component: { template: '<div />' },
        },
      ],
    });
    router.push('/accounts/5/sessions/42');
    await router.isReady();
    const wrapper = mount(Session, {
      attachTo: document.body,
      global: { plugins: [router] },
    });
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toContain(
      "Couldn't load this conversation"
    );
  });

  it('the turn view scrolls to the turn in the address', async () => {
    const scrolled = [];
    Element.prototype.scrollIntoView = vi.fn(function scroll() {
      scrolled.push(this.id);
    });
    const turns = [fullTurn({ id: 7 }), fullTurn({ id: 8 })];
    const { wrapper, router } = await mountPage({ turns }, '#turn-8');
    expect(scrolled).toEqual(['turn-8']);
    await router.push({ hash: '#turn-7' });
    await flushPromises();
    expect(scrolled).toEqual(['turn-8', 'turn-7']);
    wrapper.unmount();
  });

  it('stays at the top for an address with no turn, or one that is gone', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    await mountPage({ turns: [fullTurn()] });
    await mountPage({ turns: [fullTurn()] }, '#turn-999');
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});
