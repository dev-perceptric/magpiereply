import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Behavior from '../pages/Behavior.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { behavior: vi.fn(), updateBehavior: vi.fn() },
}));

const SAVE_DELAY_MS = 800;
const live = {
  name: 'Magpie',
  tone: 'neutral',
  instructions: '',
  handoff_rules: [],
  updated_at: null,
};
const draft = { ...live, updated_at: '2026-12-14T09:00:00.123456+00:00' };

const mountPage = async () => {
  aiAgentAPI.behavior.mockResolvedValue({
    data: { draft, live, unpublished: false },
  });
  const reloadNeeds = vi.fn();
  const published = ref(0);
  const flushers = [];
  const onBeforePublish = flush => {
    flushers.push(flush);
    return () => flushers.splice(flushers.indexOf(flush), 1);
  };
  const wrapper = mount(Behavior, {
    global: {
      provide: {
        aiAgent: { reloadNeeds, published, onBeforePublish },
      },
    },
  });
  await flushPromises();
  return { wrapper, reloadNeeds, published, flushers };
};

describe('Behavior page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the character count', async () => {
    const { wrapper } = await mountPage();
    await wrapper.find('textarea').setValue('a'.repeat(3990));
    expect(wrapper.text()).toContain('3,990 / 4,000');
  });

  it('marks changed fields', async () => {
    const { wrapper } = await mountPage();
    const tone = wrapper.find('fieldset');
    expect(tone.text()).not.toContain('Changed');
    await tone
      .findAll('button')
      .find(button => button.text() === 'Warm')
      .trigger('click');
    expect(tone.text()).toContain('Changed');
  });

  it('saves as a draft', async () => {
    aiAgentAPI.updateBehavior.mockResolvedValue({
      data: {
        draft: { ...draft, instructions: 'Say we.', updated_at: 'next' },
        live,
        unpublished: true,
      },
    });
    const { wrapper, reloadNeeds } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    expect(aiAgentAPI.updateBehavior).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(aiAgentAPI.updateBehavior).toHaveBeenCalledWith({
      name: 'Magpie',
      tone: 'neutral',
      instructions: 'Say we.',
      handoffRules: [],
      updatedAt: draft.updated_at,
    });
    expect(reloadNeeds).toHaveBeenCalled();
  });

  it('saves the handoff rules that are ticked', async () => {
    aiAgentAPI.updateBehavior.mockResolvedValue({
      data: { draft, live, unpublished: true },
    });
    const { wrapper } = await mountPage();
    await wrapper.find('input[type="checkbox"]').setValue(true);
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(aiAgentAPI.updateBehavior.mock.calls[0][0].handoffRules).toEqual([
      'The customer asks for a person',
    ]);
  });

  it('shows the conflict message', async () => {
    aiAgentAPI.updateBehavior.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: 'Someone else changed this. Reload to see their changes.',
        },
      },
    });
    const { wrapper } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toContain(
      'Someone else changed this. Reload to see their changes.'
    );
  });

  it('waits for a save in flight, then saves the next edit with its new version', async () => {
    aiAgentAPI.updateBehavior.mockReset();
    let finishFirst;
    aiAgentAPI.updateBehavior
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishFirst = resolve;
          })
      )
      .mockResolvedValueOnce({
        data: {
          draft: { ...draft, updated_at: 'third' },
          live,
          unpublished: true,
        },
      });
    const { wrapper } = await mountPage();
    await wrapper.find('textarea').setValue('One.');
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    await wrapper.find('textarea').setValue('One. Two.');
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(aiAgentAPI.updateBehavior).toHaveBeenCalledTimes(1);
    finishFirst({
      data: {
        draft: { ...draft, updated_at: 'second' },
        live,
        unpublished: true,
      },
    });
    await flushPromises();
    expect(aiAgentAPI.updateBehavior).toHaveBeenCalledTimes(2);
    expect(aiAgentAPI.updateBehavior.mock.calls[1][0]).toMatchObject({
      instructions: 'One. Two.',
      updatedAt: 'second',
    });
  });

  it('saves pending edits before a publish and keeps them after it', async () => {
    aiAgentAPI.updateBehavior.mockReset();
    aiAgentAPI.updateBehavior.mockResolvedValue({
      data: {
        draft: { ...draft, instructions: 'Say we.', updated_at: 'next' },
        live,
        unpublished: true,
      },
    });
    const { wrapper, published, flushers } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    expect(flushers).toHaveLength(1);
    const ok = await flushers[0]();
    expect(ok).toBe(true);
    expect(aiAgentAPI.updateBehavior).toHaveBeenCalledTimes(1);
    published.value += 1;
    await flushPromises();
    expect(wrapper.find('textarea').element.value).toBe('Say we.');
  });

  it('tells the publish to stop when the pending save fails', async () => {
    aiAgentAPI.updateBehavior.mockReset();
    aiAgentAPI.updateBehavior.mockRejectedValue({
      response: {
        data: {
          error: 'Someone else changed this. Reload to see their changes.',
        },
      },
    });
    const { wrapper, flushers } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    expect(await flushers[0]()).toBe(false);
  });
});
