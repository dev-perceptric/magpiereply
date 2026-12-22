import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import AskAiDialog from '../components/AskAiDialog.vue';
import { change, changeSet, policy } from './changes';

withFullI18n();

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ({ value: [{ id: 4, name: 'Website chat' }] }),
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    aiUsage: vi.fn(),
    askAi: vi.fn(),
    changeSet: vi.fn(),
    keepChangeSet: vi.fn(),
  },
}));

const working = changeSet({
  origin: 'ask',
  status: 'working',
  counts: { pending: 0, kept: 0, dropped: 0 },
});
const TURN = {
  id: 9,
  conversation_id: 41,
  created_at: '2026-12-21T10:00:00.000Z',
};

let wrapper;
const mountDialog = async (props = {}, pageName = 'ai_agent_guidance') => {
  const page = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: pageName, component: page },
      {
        path: '/sessions/:conversationId',
        name: 'ai_agent_session',
        component: page,
      },
    ],
  });
  await router.push('/');
  wrapper = mount(AskAiDialog, {
    props,
    attachTo: document.body,
    global: {
      plugins: [router],
      provide: { aiAgent: { trainChanged: ref(0), reloadNeeds: vi.fn() } },
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const ask = async () => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('AskAiDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    aiAgentAPI.aiUsage.mockResolvedValue({
      data: { requests_used: 199, requests_limit: 200 },
    });
    aiAgentAPI.askAi.mockResolvedValue({ data: { set: working } });
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: working, changes: [] },
    });
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it('asks with the words it opened with, and the page', async () => {
    await mountDialog({ request: 'Be warmer' });
    expect(wrapper.find('textarea').element.value).toBe('Be warmer');
    expect(wrapper.text()).toContain('1 AI request left this month');
    await ask();
    expect(aiAgentAPI.askAi).toHaveBeenCalledWith({
      request: 'Be warmer',
      page: 'guidance',
      turnId: null,
    });
  });

  it('sends no page where nothing can be drafted, and needs some words', async () => {
    await mountDialog({}, 'ai_agent_overview');
    expect(button('Ask').element.disabled).toBe(true);
    await wrapper.find('textarea').setValue('   ');
    await ask();
    expect(aiAgentAPI.askAi).not.toHaveBeenCalled();
    await wrapper.find('textarea').setValue('Shorter replies');
    await ask();
    expect(aiAgentAPI.askAi).toHaveBeenCalledWith({
      request: 'Shorter replies',
      page: null,
      turnId: null,
    });
  });

  it('shows that Magpie is drafting until the set is ready', async () => {
    await mountDialog({ request: 'Be warmer' });
    await ask();
    expect(wrapper.text()).toContain('Magpie is drafting…');
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet({ origin: 'ask' }), changes: [change()] },
    });
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).not.toContain('Magpie is drafting…');
    expect(wrapper.find('[data-change="1"]').exists()).toBe(true);
    expect(wrapper.text()).toContain(
      'Nothing changes until you keep it, and nothing goes live until you publish.'
    );
  });

  it('shows every removal and keeps nothing until asked', async () => {
    const removals = [1, 2, 3].map(id =>
      change({
        id,
        op: 'remove',
        value: null,
        before: policy({ title: `Policy ${id}` }),
      })
    );
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet({ origin: 'ask' }), changes: removals },
    });
    aiAgentAPI.keepChangeSet.mockResolvedValue({
      data: {
        set: changeSet({ origin: 'ask' }),
        changes: removals.map(item => ({ ...item, status: 'kept' })),
        kept: 3,
        failed: [],
      },
    });
    await mountDialog({ request: 'Remove the old policies' });
    await ask();
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).toContain('Removes 3 items');
    [1, 2, 3].forEach(id =>
      expect(wrapper.find(`[data-change="${id}"]`).text()).toContain(
        `Policy ${id}`
      )
    );
    expect(aiAgentAPI.keepChangeSet).not.toHaveBeenCalled();
    await button('Keep all').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.keepChangeSet).toHaveBeenCalledWith(7);
    expect(wrapper.text()).not.toContain('Removes 3 items');
  });

  it('shows the failed sentence when the set fails', async () => {
    const sentence = "Magpie couldn't draft that. Try again in a moment.";
    aiAgentAPI.changeSet.mockResolvedValue({
      data: {
        set: { ...working, status: 'failed', error: sentence },
        changes: [],
      },
    });
    await mountDialog({ request: 'Be warmer' });
    await ask();
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find('[role="alert"]').text()).toBe(sentence);
    expect(button('Try again')).toBeDefined();
  });

  it("sends the turn, and its chip links back to the turn's anchor", async () => {
    await mountDialog({ turn: TURN });
    const chip = wrapper.find('[data-test="turn-chip"]');
    expect(chip.text()).toContain('Turn at');
    expect(chip.attributes('href')).toBe('/sessions/41#turn-9');
    await wrapper.find('textarea').setValue('This was too long');
    await ask();
    expect(aiAgentAPI.askAi).toHaveBeenCalledWith({
      request: 'This was too long',
      page: 'guidance',
      turnId: 9,
    });
    await chip.trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows the limit sentence on 429', async () => {
    const sentence =
      "You've used this month's 200 AI requests. They come back on January 1.";
    aiAgentAPI.askAi.mockRejectedValue({
      response: { status: 429, data: { error: sentence } },
    });
    await mountDialog({ request: 'Be warmer' });
    await ask();
    expect(wrapper.find('[role="alert"]').text()).toBe(sentence);
  });
});
