import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Performance from '../pages/Performance.vue';
import { pickOption } from './menuSelect';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { report: vi.fn(), overview: vi.fn(), summary: vi.fn() },
}));

const EMPTY = {
  handled: 0,
  solved: 0,
  handed_off: 0,
  reopened: 0,
  stayed_solved: 0,
  settled: 0,
  seconds_to_solve: null,
};
const NO_RATINGS = {
  solved: { rated: 0, good: 0 },
  helped: { rated: 0, good: 0 },
  people: { rated: 0, good: 0 },
};
const REPORT = {
  days: 30,
  chats: {
    current: {
      handled: 200,
      solved: 90,
      handed_off: 40,
      reopened: 6,
      stayed_solved: 45,
      settled: 50,
      seconds_to_solve: 5400,
    },
    previous: { ...EMPTY, handled: 100, solved: 30 },
  },
  reasons: [
    { reason: 'missing_knowledge', count: 25, previous: 30 },
    { reason: 'asked_for_person', count: 15, previous: 0 },
    { reason: 'tool_failed', count: 0, previous: 4 },
  ],
  ratings: {
    current: { ...NO_RATINGS, solved: { rated: 10, good: 9 } },
    previous: NO_RATINGS,
  },
};

const page = name => ({
  path: `/${name}`,
  name,
  component: { template: '<div />' },
});
const mountPage = async (report = REPORT, path = '/performance') => {
  aiAgentAPI.report.mockResolvedValue({ data: report });
  aiAgentAPI.overview.mockResolvedValue({ data: { weeks: [] } });
  aiAgentAPI.summary.mockResolvedValue({
    data: { month: { cost_usd: 1, cap_usd: 50 }, last_30_days: {} },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/performance', component: Performance },
      ...[
        'ai_agent_sessions',
        'ai_agent_answers',
        'ai_agent_connectors',
        'csat_reports',
      ].map(page),
    ],
  });
  router.push(path);
  await router.isReady();
  const wrapper = mount(Performance, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
};
const tile = (wrapper, key) => wrapper.find(`[data-number="${key}"]`);

describe('Performance', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows each number against the period before, and opens its chats', async () => {
    const { wrapper } = await mountPage();
    expect(tile(wrapper, 'handled').text()).toContain('200');
    expect(tile(wrapper, 'handled').text()).toContain('Period before: 100');
    expect(tile(wrapper, 'solved').text()).toContain('45%');
    expect(tile(wrapper, 'solved').text()).toContain('90 chats');
    expect(tile(wrapper, 'solved').text()).toContain('Period before: 30%');
    // Out of the chats old enough to say.
    expect(tile(wrapper, 'stayed_solved').text()).toContain('90%');
    expect(tile(wrapper, 'time_to_solve').text()).toContain('1.5 hr');
    expect(tile(wrapper, 'reopened').attributes('href')).toBe(
      '/ai_agent_sessions?group=reopened&days=30'
    );
  });

  it('lists why chats went to people, with the page that helps', async () => {
    const { wrapper } = await mountPage();
    const rows = wrapper.findAll('[data-reason]');
    expect(rows.map(row => row.attributes('data-reason'))).toEqual([
      'missing_knowledge',
      'asked_for_person',
    ]);
    expect(rows[0].findAll('a').map(link => link.attributes('href'))).toEqual([
      '/ai_agent_sessions?reason=missing_knowledge&days=30',
      '/ai_agent_answers',
    ]);
    // A person should have this one, so there's nothing to fix.
    expect(rows[1].findAll('a')).toHaveLength(1);
  });

  it('shows ratings by who finished the chat', async () => {
    const { wrapper } = await mountPage();
    expect(wrapper.find('[data-rating="solved"]').text()).toContain('90%');
    expect(wrapper.find('[data-rating="people"]').text()).toContain('–');
    expect(wrapper.find('[data-rating="people"] a').attributes('href')).toBe(
      '/csat_reports'
    );
  });

  it('changes the period in the address', async () => {
    const { wrapper, router } = await mountPage();
    expect(aiAgentAPI.report).toHaveBeenCalledWith('30');
    await pickOption(wrapper.find('[data-test="report-days"]'), '7');
    await flushPromises();
    expect(router.currentRoute.value.query.days).toBe('7');
    expect(aiAgentAPI.report).toHaveBeenLastCalledWith('7');
  });

  it('has nothing to divide by for a new team', async () => {
    const { wrapper } = await mountPage({
      days: 30,
      chats: { current: EMPTY, previous: EMPTY },
      reasons: [],
      ratings: { current: NO_RATINGS, previous: NO_RATINGS },
    });
    expect(tile(wrapper, 'solved').text()).toContain('–');
    expect(wrapper.text()).toContain('No chats went to people');
    expect(wrapper.text()).toContain('No ratings in this period.');
  });
});
