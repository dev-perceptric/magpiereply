import { defineComponent, h, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useTrainSection } from '../composables/useTrainSection';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
  },
}));

const STALE = 'Someone else changed this. Reload to see their changes.';
const pair = (value, updatedAt = 't1') => ({
  data: {
    draft: { value, updated_at: updatedAt },
    live: { value: 'live', updated_at: 't0' },
    unpublished: true,
  },
});

// Mounts a component that uses the composable inside a layout-like provider.
const mountSection = () => {
  const published = ref(0);
  const trainChanged = ref(0);
  const flushers = new Set();
  const stopped = vi.fn();
  const aiAgent = {
    published,
    trainChanged,
    reloadNeeds: vi.fn(),
    onBeforePublish: flush => {
      flushers.add(flush);
      return () => {
        flushers.delete(flush);
        stopped();
      };
    },
  };
  let section;
  const wrapper = mount(
    defineComponent({
      setup() {
        section = useTrainSection('guidance');
        return () => h('div');
      },
    }),
    { global: { provide: { aiAgent } } }
  );
  return {
    wrapper,
    section: () => section,
    published,
    trainChanged,
    flushers,
    aiAgent,
    stopped,
  };
};

describe('useTrainSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    aiAgentAPI.trainSection.mockResolvedValue(pair('first'));
  });

  it('loads the draft and the live copy', async () => {
    const { section } = mountSection();
    await flushPromises();
    expect(aiAgentAPI.trainSection).toHaveBeenCalledWith('guidance');
    expect(section().draft.value).toBe('first');
    expect(section().live.value).toBe('live');
    expect(section().unpublished.value).toBe(true);
    expect(section().loading.value).toBe(false);
  });

  it('saves one at a time and keeps the newest value', async () => {
    const { section } = mountSection();
    await flushPromises();
    let resolveFirst;
    aiAgentAPI.updateTrainSection
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce(pair('B', 't3'));
    const first = section().save('A');
    await flushPromises();
    const second = section().save('B');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledTimes(1);
    resolveFirst(pair('A', 't2'));
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledTimes(2);
    expect(aiAgentAPI.updateTrainSection).toHaveBeenNthCalledWith(
      1,
      'guidance',
      'A',
      't1'
    );
    expect(aiAgentAPI.updateTrainSection).toHaveBeenNthCalledWith(
      2,
      'guidance',
      'B',
      't2'
    );
  });

  it('returns false and shows the server sentence on 409', async () => {
    const { section } = mountSection();
    await flushPromises();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 409, data: { error: STALE } },
    });
    expect(await section().save('A')).toBe(false);
    expect(section().error.value).toBe(STALE);
    section().discardError();
    expect(section().error.value).toBe('');
  });

  it('restores the last accepted draft when a save is rejected', async () => {
    const { section } = mountSection();
    await flushPromises();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 422, data: { error: 'Too long.' } },
    });
    expect(await section().save('A')).toBe(false);
    expect(section().draft.value).toBe('first');
    expect(section().error.value).toBe('Too long.');
  });

  it('flushes pending edits before a publish and stops when that fails', async () => {
    const { section, flushers } = mountSection();
    await flushPromises();
    expect(flushers.size).toBe(1);
    const [flush] = flushers;
    expect(await flush()).toBe(true);
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();

    section().draft.value = 'edited';
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 422, data: { error: 'Too long.' } },
    });
    expect(await flush()).toBe(false);
    expect(section().error.value).toBe('Too long.');
  });

  it('refreshes the live copy after a publish and keeps the draft being edited', async () => {
    const { section, published } = mountSection();
    await flushPromises();
    section().draft.value = 'typing';
    aiAgentAPI.trainSection.mockResolvedValue({
      data: {
        draft: { value: 'first', updated_at: 't1' },
        live: { value: 'first', updated_at: 't9' },
        unpublished: false,
      },
    });
    published.value += 1;
    await flushPromises();
    expect(section().live.value).toBe('first');
    expect(section().unpublished.value).toBe(false);
    expect(section().draft.value).toBe('typing');
  });

  it('shows a kept AI draft once the save under way is in', async () => {
    const { section, trainChanged } = mountSection();
    await flushPromises();
    let finishSave;
    aiAgentAPI.updateTrainSection.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishSave = resolve;
        })
    );
    section().save('mine');
    await flushPromises();
    aiAgentAPI.trainSection.mockClear();
    aiAgentAPI.trainSection.mockResolvedValue(pair('mine and AI', 't3'));
    trainChanged.value += 1;
    await flushPromises();
    expect(aiAgentAPI.trainSection).not.toHaveBeenCalled();

    finishSave(pair('mine', 't2'));
    await flushPromises();
    expect(section().draft.value).toBe('mine and AI');
    aiAgentAPI.updateTrainSection.mockResolvedValue(pair('next', 't4'));
    await section().save('next');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenLastCalledWith(
      'guidance',
      'next',
      't3'
    );
  });

  it('still says a save failed when a kept AI draft reloads the page', async () => {
    const { section, trainChanged } = mountSection();
    await flushPromises();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 409, data: { error: STALE } },
    });
    section().save('mine');
    trainChanged.value += 1;
    await flushPromises();
    expect(section().error.value).toBe(STALE);
  });

  it('keeps the old updated_at after a publish, so a stale save still gets a 409', async () => {
    const { section, published } = mountSection();
    await flushPromises();
    aiAgentAPI.trainSection.mockResolvedValue({
      data: {
        draft: { value: 'someone else', updated_at: 't2' },
        live: { value: 'first', updated_at: 't9' },
        unpublished: false,
      },
    });
    published.value += 1;
    await flushPromises();
    aiAgentAPI.updateTrainSection.mockResolvedValue(pair('mine', 't3'));
    await section().save('mine');
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'guidance',
      'mine',
      't1'
    );
  });

  it('flushes nothing and returns true while the section is still loading', async () => {
    aiAgentAPI.trainSection.mockImplementation(() => new Promise(() => {}));
    const { flushers } = mountSection();
    await flushPromises();
    const [flush] = flushers;
    expect(await flush()).toBe(true);
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
  });

  it('stops registering when the page goes away', async () => {
    const { wrapper, flushers, stopped } = mountSection();
    await flushPromises();
    wrapper.unmount();
    expect(flushers.size).toBe(0);
    expect(stopped).toHaveBeenCalled();
  });
});
