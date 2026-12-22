import { defineComponent, h, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useChangeSet } from '../composables/useChangeSet';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    changeSet: vi.fn(),
    keepChange: vi.fn(),
    dropChange: vi.fn(),
    keepChangeSet: vi.fn(),
    dropChangeSet: vi.fn(),
  },
}));

const POLL_MS = 2000;
const change = (id, status = 'pending') => ({
  id,
  section: 'guidance',
  op: 'add',
  status,
});
const answer = (changes, set = {}) => ({
  data: { set: { id: 7, status: 'ready', error: null, ...set }, changes },
});
const working = answer([], { status: 'working' });
const refusal = error => ({ response: { status: 409, data: { error } } });

const mountSet = () => {
  const aiAgent = { trainChanged: ref(0), reloadNeeds: vi.fn() };
  let review;
  const wrapper = mount(
    defineComponent({
      setup() {
        review = useChangeSet(7);
        return () => h('div');
      },
    }),
    { global: { provide: { aiAgent } } }
  );
  return { wrapper, review, aiAgent };
};

describe('useChangeSet', () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.useRealTimers());

  it('loads the set and counts what is pending', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([change(1), change(2, 'kept'), change(3)])
    );
    const { review } = mountSet();
    await review.load();
    expect(aiAgentAPI.changeSet).toHaveBeenCalledWith(7);
    expect(review.pending.value.map(({ id }) => id)).toEqual([1, 3]);
    expect(review.loading.value).toBe(false);
  });

  it('shows why a set could not load', async () => {
    aiAgentAPI.changeSet.mockRejectedValue(
      refusal("That draft isn't there anymore.")
    );
    const { review } = mountSet();
    await review.load();
    expect(review.error.value).toBe("That draft isn't there anymore.");
  });

  it('tells the open page after a keep, and only then', async () => {
    const { review, aiAgent } = mountSet();
    aiAgentAPI.dropChange.mockResolvedValue(
      answer([change(1), change(2, 'dropped')])
    );
    await review.drop(change(2));
    expect(aiAgentAPI.dropChange).toHaveBeenCalledWith(2);
    expect(aiAgent.trainChanged.value).toBe(0);

    aiAgentAPI.keepChange.mockResolvedValue(
      answer([change(1, 'kept'), change(2, 'dropped')])
    );
    expect(await review.keep(change(1), { title: 'Edited' })).toBe(true);
    expect(aiAgentAPI.keepChange).toHaveBeenCalledWith(1, {
      section: 'guidance',
      value: { title: 'Edited' },
    });
    expect(aiAgent.trainChanged.value).toBe(1);
    expect(aiAgent.reloadNeeds).toHaveBeenCalledTimes(1);
    expect(review.pending.value).toEqual([]);
  });

  it('puts a refused keep on its own change until it is tried again', async () => {
    const { review, aiAgent } = mountSet();
    aiAgentAPI.keepChange.mockRejectedValueOnce(refusal('This changed.'));
    expect(await review.keep(change(1))).toBe(false);
    expect(review.changeErrors.value).toEqual({ 1: 'This changed.' });
    expect(aiAgent.trainChanged.value).toBe(0);

    aiAgentAPI.keepChange.mockResolvedValueOnce(answer([change(1, 'kept')]));
    await review.keep(change(1));
    expect(review.changeErrors.value).toEqual({});
  });

  it('keeps a whole set and says which drafts could not go in', async () => {
    const { review, aiAgent } = mountSet();
    aiAgentAPI.keepChangeSet.mockResolvedValue({
      data: {
        ...answer([change(1, 'kept'), change(2)]).data,
        kept: 1,
        failed: [{ id: 2, error: 'This changed.' }],
      },
    });
    await review.keepAll();
    expect(aiAgentAPI.keepChangeSet).toHaveBeenCalledWith(7);
    expect(review.changeErrors.value).toEqual({ 2: 'This changed.' });
    expect(aiAgent.trainChanged.value).toBe(1);
  });

  it('drops a whole set without touching the page', async () => {
    const { review, aiAgent } = mountSet();
    aiAgentAPI.dropChangeSet.mockResolvedValue(answer([change(1, 'dropped')]));
    await review.dropAll();
    expect(review.pending.value).toEqual([]);
    expect(aiAgent.trainChanged.value).toBe(0);
  });

  it('polls until the set is ready', async () => {
    vi.useFakeTimers();
    aiAgentAPI.changeSet
      .mockResolvedValueOnce(working)
      .mockRejectedValueOnce(new Error('offline for a moment'))
      .mockResolvedValue(answer([change(1)]));
    const { review } = mountSet();
    review.follow({ id: 7, status: 'working' }, POLL_MS);
    expect(review.working.value).toBe(true);
    await vi.advanceTimersByTimeAsync(POLL_MS * 3);
    expect(review.working.value).toBe(false);
    expect(review.changes.value).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(POLL_MS * 5);
    expect(aiAgentAPI.changeSet).toHaveBeenCalledTimes(3);
  });

  it('shows the failed sentence when the set fails', async () => {
    vi.useFakeTimers();
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([], { status: 'failed', error: "Magpie couldn't draft that." })
    );
    const { review } = mountSet();
    review.poll(POLL_MS);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(review.failed.value).toBe(true);
    expect(review.error.value).toBe("Magpie couldn't draft that.");
  });

  it('gives up when the time runs out', async () => {
    vi.useFakeTimers();
    aiAgentAPI.changeSet.mockResolvedValue(working);
    const { review } = mountSet();
    review.poll(POLL_MS, POLL_MS * 3);
    await vi.advanceTimersByTimeAsync(POLL_MS * 10);
    expect(aiAgentAPI.changeSet).toHaveBeenCalledTimes(3);
    expect(review.failed.value).toBe(true);
    expect(review.working.value).toBe(false);
    expect(review.error.value).toBe(
      "Magpie couldn't draft that. Try again in a moment."
    );
  });

  it('stops polling when asked and when the page closes', async () => {
    vi.useFakeTimers();
    aiAgentAPI.changeSet.mockResolvedValue(working);
    const { review, wrapper } = mountSet();
    review.poll(POLL_MS);
    review.stopPolling();
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(aiAgentAPI.changeSet).not.toHaveBeenCalled();
    review.poll(POLL_MS);
    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(aiAgentAPI.changeSet).not.toHaveBeenCalled();
    await flushPromises();
  });

  it('does not start polling after the page closed', async () => {
    vi.useFakeTimers();
    const { review, wrapper } = mountSet();
    wrapper.unmount();
    review.follow({ id: 7, status: 'working' }, POLL_MS);
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(aiAgentAPI.changeSet).not.toHaveBeenCalled();
  });
});
