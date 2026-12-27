import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Sessions from '../pages/Sessions.vue';
import { pickOption } from './menuSelect';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { sessions: vi.fn() } }));
vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ getters: {}, dispatch: vi.fn() }),
  useMapGetter: () => ref([{ id: 1, title: 'refund' }]),
}));

const session = (id, over = {}) => ({
  conversation_id: id,
  channel: 'chat',
  inbox_id: 3,
  first_at: '2026-12-19T10:00:00.000000Z',
  last_at: '2026-12-19T11:00:00.000000Z',
  turns: 2,
  cost_usd: '0.01230',
  labels: ['refund'],
  handoff: false,
  outcome: 'solved',
  last_reply: 'Done',
  ...over,
});

const mountPage = async (data, path = '/sessions') => {
  aiAgentAPI.sessions.mockResolvedValue({ data });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/sessions', name: 'ai_agent_sessions', component: Sessions },
      {
        path: '/sessions/:conversationId',
        name: 'ai_agent_session',
        component: { template: '<div />' },
      },
    ],
  });
  router.push(path);
  await router.isReady();
  const wrapper = mount(Sessions, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
};

describe('Sessions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders rows from the API', async () => {
    const { wrapper } = await mountPage({
      sessions: [session(11), session(12, { outcome: 'handed_off' })],
      next_before: null,
    });
    const rows = wrapper.findAll('[data-test="session"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('Conversation #11');
    expect(rows[0].text()).toContain('refund');
    expect(rows[0].text()).toContain('Solved');
    expect(rows[0].text()).toContain('$0.0123');
    expect(rows[1].text()).toContain('Handed off');
    expect(wrapper.find('[data-test="load-more"]').exists()).toBe(false);
  });

  it('calls the API with a filter and updates the URL query', async () => {
    const { wrapper, router } = await mountPage({
      sessions: [session(11)],
      next_before: null,
    });
    await pickOption(wrapper.find('[data-test="filter-channel"]'), 'email');
    await flushPromises();
    expect(router.currentRoute.value.query.channel).toBe('email');
    const [params] = aiAgentAPI.sessions.mock.calls.at(-1);
    expect(params.channel).toBe('email');
    expect(params.from).toBeTruthy();
  });

  it('sends from and to exactly 90 days apart for the 90 day range', async () => {
    await mountPage({ sessions: [], next_before: null }, '/sessions?days=90');
    const [params] = aiAgentAPI.sessions.mock.calls[0];
    expect(new Date(params.to) - new Date(params.from)).toBe(
      90 * 24 * 60 * 60 * 1000
    );
  });

  it('falls back to 30 days for a days value that is not offered', async () => {
    await mountPage({ sessions: [], next_before: null }, '/sessions?days=abc');
    const [params] = aiAgentAPI.sessions.mock.calls[0];
    expect(new Date(params.to) - new Date(params.from)).toBe(
      30 * 24 * 60 * 60 * 1000
    );
  });

  it('keeps shown rows and shows the copy when Load more fails', async () => {
    const { wrapper } = await mountPage({
      sessions: [session(11)],
      next_before: '2026-12-19T11:00:00.000000Z',
    });
    aiAgentAPI.sessions.mockRejectedValue({
      response: { data: { error: 'raw server text' } },
    });
    await wrapper.find('[data-test="load-more"]').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('[data-test="session"]')).toHaveLength(1);
    expect(wrapper.text()).toContain("Couldn't load sessions");
    expect(wrapper.text()).not.toContain('raw server text');
  });

  it('reads filters from the URL query', async () => {
    await mountPage(
      { sessions: [], next_before: null },
      '/sessions?outcome=open&handoff=true'
    );
    const [params] = aiAgentAPI.sessions.mock.calls[0];
    expect(params.outcome).toBe('open');
    expect(params.handoff).toBe('true');
  });

  it('loads more with next_before and appends', async () => {
    const { wrapper } = await mountPage({
      sessions: [session(11)],
      next_before: '2026-12-19T11:00:00.000000Z',
    });
    aiAgentAPI.sessions.mockResolvedValue({
      data: { sessions: [session(10)], next_before: null },
    });
    await wrapper.find('[data-test="load-more"]').trigger('click');
    await flushPromises();
    const [params] = aiAgentAPI.sessions.mock.calls.at(-1);
    expect(params.before).toBe('2026-12-19T11:00:00.000000Z');
    expect(wrapper.findAll('[data-test="session"]')).toHaveLength(2);
    expect(wrapper.find('[data-test="load-more"]').exists()).toBe(false);
  });

  it('opens the turn view when a row is clicked', async () => {
    const { wrapper, router } = await mountPage({
      sessions: [session(11)],
      next_before: null,
    });
    await wrapper.find('[data-test="session"]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_session');
    expect(router.currentRoute.value.params.conversationId).toBe('11');
  });

  it('shows the empty state when there are no sessions', async () => {
    const { wrapper } = await mountPage({ sessions: [], next_before: null });
    expect(wrapper.text()).toContain('No sessions yet');
    expect(wrapper.find('[data-test="session"]').exists()).toBe(false);
  });

  it('shows the chats behind a number on Performance until that is removed', async () => {
    const { wrapper, router } = await mountPage(
      { sessions: [], next_before: null },
      '/sessions?reason=missing_knowledge&days=7'
    );
    expect(aiAgentAPI.sessions.mock.lastCall[0]).toMatchObject({
      reason: 'missing_knowledge',
    });
    const chip = wrapper.find('[data-test="report-filter"]');
    expect(chip.text()).toContain("Magpie didn't know the answer");
    await chip.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ days: '7' });
    expect(wrapper.find('[data-test="report-filter"]').exists()).toBe(false);
  });
});
