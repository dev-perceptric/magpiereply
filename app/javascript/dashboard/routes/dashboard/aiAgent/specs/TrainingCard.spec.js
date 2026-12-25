import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import TrainingCard from '../components/TrainingCard.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { gaps: vi.fn(), addSnippet: vi.fn(), dismissGap: vi.fn() },
}));
vi.mock('dashboard/api/voiceAgents', () => ({
  default: { overview: vi.fn(), teach: vi.fn() },
}));

const GAP = {
  id: 4,
  question: 'Do you ship to Canada?',
  answer: 'Yes, in 5 days.',
  voice_agent_id: null,
};

const mountCard = async (gaps, props = {}) => {
  aiAgentAPI.gaps.mockResolvedValue({ data: { gaps } });
  const wrapper = mount(TrainingCard, {
    props: { conversationId: 7, ...props },
    global: { directives: { tooltip: () => {} } },
  });
  await flushPromises();
  return wrapper;
};
const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text() === text);

describe('TrainingCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    voiceAgentsAPI.overview.mockResolvedValue({
      data: {
        status: 'ready',
        agents: [{ id: 3, name: 'Riley' }],
        numbers: [],
      },
    });
  });
  afterEach(() => vi.useRealTimers());

  it('stays hidden until a question has an answer to learn from', async () => {
    const wrapper = await mountCard([{ ...GAP, answer: null }]);
    expect(aiAgentAPI.gaps).toHaveBeenCalledWith(7);
    expect(wrapper.find('section').exists()).toBe(false);
  });

  it('saves the answer for the chat agent and closes the question', async () => {
    const wrapper = await mountCard([GAP]);
    await button(wrapper, 'Save answer').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.addSnippet).toHaveBeenCalledWith({
      title: GAP.question,
      body: GAP.answer,
      gapId: 4,
    });
    expect(voiceAgentsAPI.teach).not.toHaveBeenCalled();
    expect(wrapper.find('section').exists()).toBe(false);
  });

  it('teaches the phone agent a question from a call', async () => {
    const wrapper = await mountCard([
      { ...GAP, answer: null, voice_agent_id: 3 },
    ]);
    expect(button(wrapper, 'Riley').attributes('aria-pressed')).toBe('true');
    expect(button(wrapper, 'Save answer').attributes('disabled')).toBeDefined();
    await wrapper.find('textarea').setValue('Yes.');
    await button(wrapper, 'Save answer').trigger('click');
    await flushPromises();
    expect(voiceAgentsAPI.teach).toHaveBeenCalledWith({
      title: GAP.question,
      body: 'Yes.',
      voiceAgentIds: [3],
      gapId: 4,
    });
    expect(aiAgentAPI.addSnippet).not.toHaveBeenCalled();
  });

  it("doesn't teach the phone agent twice when the chat agent's save is retried", async () => {
    const wrapper = await mountCard([GAP]);
    await button(wrapper, 'Riley').trigger('click');
    aiAgentAPI.addSnippet.mockRejectedValueOnce(new Error('offline'));
    await button(wrapper, 'Save answer').trigger('click');
    await flushPromises();
    await button(wrapper, 'Save answer').trigger('click');
    await flushPromises();
    expect(voiceAgentsAPI.teach).toHaveBeenCalledTimes(1);
    expect(voiceAgentsAPI.teach.mock.calls[0][0].gapId).toBeNull();
    expect(aiAgentAPI.addSnippet).toHaveBeenCalledTimes(2);
  });

  it('looks again after a reply, and keeps an answer being edited', async () => {
    vi.useFakeTimers();
    const wrapper = await mountCard([]);
    aiAgentAPI.gaps.mockResolvedValue({ data: { gaps: [GAP] } });
    await wrapper.setProps({ replyCount: 1 });
    await vi.advanceTimersByTimeAsync(1500);
    expect(wrapper.find('textarea').element.value).toBe(GAP.answer);
    await wrapper.find('textarea').setValue('My own words.');
    await vi.advanceTimersByTimeAsync(4000);
    expect(wrapper.find('textarea').element.value).toBe('My own words.');
  });
});
