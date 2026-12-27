import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spend from '../pages/Spend.vue';
import { pickOption, selectValue } from './menuSelect';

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
  other: {
    tests_usd: '0.20000',
    preview_usd: '0.10000',
    drafting_usd: '0.70000',
    helpers_usd: '0.02000',
  },
  month: {
    cost_usd: '12.50000',
    turns_usd: '10.00000',
    tests_usd: '1.00000',
    preview_usd: '0.50000',
    drafting_usd: '0.75000',
    helpers_usd: '0.03000',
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
    expect(wrapper.find('[data-test="month-other"]').text()).toContain('$0.22');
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

  it('spend shows drafting apart from preview', async () => {
    const wrapper = await mountPage();
    const month = key => wrapper.find(`[data-test="month-${key}"]`).text();
    expect(month('drafting')).toBe('Drafting with AI$0.75');
    expect(month('helpers')).toBe('Checks and summaries$0.03');
    expect(month('preview')).toBe('Preview try-outs$0.50');
    const range = wrapper.find('[data-test="range-other"]').text();
    expect(range).toContain('Drafting with AI$0.70');
    expect(range).toContain('Preview try-outs$0.10');
  });

  it('refetches when the range changes', async () => {
    const wrapper = await mountPage();
    aiAgentAPI.spend.mockResolvedValue({ data: spendData(90) });
    await pickOption(wrapper.find('[data-test="spend-range"]'), '90');
    await flushPromises();
    expect(aiAgentAPI.spend).toHaveBeenLastCalledWith(90, expect.any(Object));
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(90);
    expect(wrapper.find('h2').text()).toBe('Last 90 days');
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

  it.each(['5$', 'abc', '1.234'])(
    'shows an error and sends nothing for a conversation limit of %s',
    async value => {
      const wrapper = await mountPage();
      await capInputs(wrapper).conversation.setValue(value);
      await wrapper.find('[data-test="save-caps"]').trigger('click');
      await flushPromises();
      expect(aiAgentAPI.setCaps).not.toHaveBeenCalled();
      expect(wrapper.find('[data-test="conversation-cap"]').text()).toContain(
        'up to 2 decimals'
      );
    }
  );

  it('says a paid plan covers the spend, and caps the limit at the plan', async () => {
    const data = spendData();
    data.month.plan_budget_usd = '120.00';
    const wrapper = await mountPage(data);
    expect(wrapper.text()).toContain('Your plan covers all of this');

    await capInputs(wrapper).monthly.setValue('121');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="monthly-cap"]').text()).toContain(
      'Your plan covers up to $120 a month'
    );
  });

  it('rejects a monthly limit with more than 2 decimals', async () => {
    const wrapper = await mountPage();
    await capInputs(wrapper).monthly.setValue('10.555');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="monthly-cap"]').text()).toContain(
      'up to 2 decimals'
    );
  });

  it('accepts a monthly limit of 0 and sends it as 0', async () => {
    aiAgentAPI.setCaps.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await capInputs(wrapper).monthly.setValue('0');
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setCaps).toHaveBeenCalledWith({
      monthlyCapUsd: 0,
      conversationCapUsd: 2,
    });
  });

  it('shows the save error when saving the limits fails', async () => {
    aiAgentAPI.setCaps.mockRejectedValue(new Error('boom'));
    const wrapper = await mountPage();
    await wrapper.find('[data-test="save-caps"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('form [role="alert"]').text()).toContain(
      "Couldn't save your limits"
    );
  });

  it('draws an all-zero range without error', async () => {
    const zeroDays = dayList(7).map(day => ({ ...day, cost_usd: '0.00000' }));
    const wrapper = await mountPage(spendData(7, { days: zeroDays }));
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(7);
    expect(wrapper.find('svg[role="img"]').attributes('aria-label')).toContain(
      '$0.00'
    );
    wrapper
      .findAll('[data-test="day-bar"] rect')
      .forEach(rect => expect(rect.attributes('height')).toBe('0'));
  });

  it('keeps the month bar and unsaved limit edits while the range reloads', async () => {
    const wrapper = await mountPage();
    await capInputs(wrapper).monthly.setValue('75');
    let finish;
    aiAgentAPI.spend.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      })
    );
    await pickOption(wrapper.find('[data-test="spend-range"]'), '90');
    await flushPromises();
    expect(wrapper.find('[data-test="range-loading"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('This month: $12.50 of $50.00');
    expect(capInputs(wrapper).monthly.element.value).toBe('75');
    finish({ data: spendData(90) });
    await flushPromises();
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(90);
    expect(capInputs(wrapper).monthly.element.value).toBe('75');
  });

  it('goes back to the previous range when a range fetch fails', async () => {
    const wrapper = await mountPage();
    aiAgentAPI.spend.mockRejectedValue(new Error('boom'));
    await pickOption(wrapper.find('[data-test="spend-range"]'), '90');
    await flushPromises();
    expect(selectValue(wrapper.find('[data-test="spend-range"]'))).toBe('30');
    expect(wrapper.find('h2').text()).toBe('Last 30 days');
    expect(wrapper.findAll('[data-test="day-bar"]')).toHaveLength(7);
    expect(wrapper.text()).toContain("Couldn't load spend");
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
