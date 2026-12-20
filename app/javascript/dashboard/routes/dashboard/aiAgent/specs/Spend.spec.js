import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spend from '../pages/Spend.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { spend: vi.fn(), setCaps: vi.fn() },
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));

const dayList = count =>
  Array.from({ length: count }, (_, index) => ({
    date: `2026-10-${String((index % 28) + 1).padStart(2, '0')}`,
    cost_usd: index === 0 ? '1.25000' : '0.50000',
  }));

const spendData = (days = 7, over = {}) => ({
  days: dayList(days),
  channels: [
    { channel: 'chat', cost_usd: '3.00000' },
    { channel: 'email', cost_usd: '1.25000' },
  ],
  top_conversations: Array.from({ length: 10 }, (_, index) => ({
    conversation_id: 100 + index,
    turns: 3,
    cost_usd: '0.40000',
  })),
  other: { tests_usd: '0.20000', preview_usd: '0.10000' },
  month: {
    cost_usd: '12.50000',
    turns_usd: '10.00000',
    tests_usd: '1.00000',
    preview_usd: '0.50000',
    cap_usd: '50.00',
    cap_reached: false,
  },
  conversation_cap_usd: '2.00',
  ...over,
});

const mounted = [];

const mountPage = async (data = spendData()) => {
  aiAgentAPI.spend.mockResolvedValue({ data });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/spend', name: 'ai_agent_spend', component: Spend },
      {
        path: '/sessions/:conversationId',
        name: 'ai_agent_session',
        component: { template: '<div />' },
      },
      {
        path: '/sessions',
        name: 'ai_agent_sessions',
        component: { template: '<div />' },
      },
    ],
  });
  router.push('/spend');
  await router.isReady();
  // Attached, so a click on the submit button submits the form.
  const wrapper = mount(Spend, {
    global: { plugins: [router] },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
};

const capInputs = wrapper => ({
  monthly: wrapper.find('[data-test="monthly-cap"] input'),
  conversation: wrapper.find('[data-test="conversation-cap"] input'),
});

describe('Spend', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.unmount());
  });

  it('draws one bar per day and reads the total in the label', async () => {
    const wrapper = await mountPage();
    expect(aiAgentAPI.spend).toHaveBeenCalledWith(30, expect.any(Object));
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(7);
    const label = wrapper.find('svg[role="img"]').attributes('aria-label');
    expect(label).toContain('$4.25');
    expect(wrapper.text()).toContain('Last 30 days');
  });

  it('shows the month against the cap with its parts and the rest as Other', async () => {
    const wrapper = await mountPage();
    const text = wrapper.text();
    expect(text).toContain('This month: $12.50 of $50.00');
    expect(text).toContain('$10.00');
    expect(text).toContain('$1.00');
    expect(text).toContain('$0.50');
    expect(wrapper.find('[data-test="month-other"]').text()).toContain('$1.00');
  });

  it('shows cost by channel and tests and Preview for the range', async () => {
    const wrapper = await mountPage();
    const channels = wrapper.find('[data-test="channels"]').text();
    expect(channels).toContain('Chat');
    expect(channels).toContain('$3.00');
    const extra = wrapper.find('[data-test="range-other"]').text();
    expect(extra).toContain('$0.20');
    expect(extra).toContain('$0.10');
  });

  it('refetches when the range changes', async () => {
    const wrapper = await mountPage();
    aiAgentAPI.spend.mockResolvedValue({ data: spendData(90) });
    await wrapper.find('[data-test="spend-range"] select').setValue('90');
    await flushPromises();
    expect(aiAgentAPI.spend).toHaveBeenLastCalledWith(90, expect.any(Object));
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(90);
    expect(wrapper.text()).toContain('Last 90 days');
  });

  it('links the ten costliest conversations to the turn view', async () => {
    const wrapper = await mountPage();
    const links = wrapper.findAll('[data-test="top-conversation"] a');
    expect(links).toHaveLength(10);
    expect(links[0].attributes('href')).toBe('/sessions/100');
  });

  it('saves both limits as numbers', async () => {
    aiAgentAPI.setCaps.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    const { monthly, conversation } = capInputs(wrapper);
    expect(monthly.element.value).toBe('50.00');
    expect(conversation.element.value).toBe('2.00');
    await monthly.setValue('80');
    await conversation.setValue('1.5');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).toHaveBeenCalledWith({
      monthlyCapUsd: 80,
      conversationCapUsd: 1.5,
    });
  });

  it('sends null when the conversation limit is cleared', async () => {
    aiAgentAPI.setCaps.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await capInputs(wrapper).conversation.setValue('');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).toHaveBeenCalledWith({
      monthlyCapUsd: 50,
      conversationCapUsd: null,
    });
  });

  it('shows an error under the field and sends nothing when a value is out of range', async () => {
    const wrapper = await mountPage();
    const { monthly, conversation } = capInputs(wrapper);
    await monthly.setValue('200000');
    await conversation.setValue('0');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="monthly-cap"]').text()).toContain(
      'from $0 to $100,000'
    );
    expect(wrapper.find('[data-test="conversation-cap"]').text()).toContain(
      'from $0.01 to $1,000'
    );
  });

  it('shows a message when spend cannot load', async () => {
    aiAgentAPI.spend.mockRejectedValue(new Error('boom'));
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/spend', name: 'ai_agent_spend', component: Spend }],
    });
    router.push('/spend');
    await router.isReady();
    const wrapper = mount(Spend, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toContain(
      "Couldn't load spend"
    );
  });
});
