import { computed, inject, onBeforeUnmount, ref, toValue } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';

const HTTP_NOT_FOUND = 404;

// One set of AI drafts: load it, wait while Magpie works on it, then keep or drop each change.
// `setId` is an id or a getter for one. A dialog that starts its own set leaves it out and calls `follow`
// with the set it got back.
export function useChangeSet(setId = null) {
  const { t } = useI18n();
  const { trainChanged, reloadNeeds } = inject('aiAgent');

  const set = ref(null);
  const changes = ref([]);
  const loading = ref(false);
  const error = ref('');
  // Why a change couldn't be kept or dropped, by change id.
  const changeErrors = ref({});
  // The id of the change being kept or dropped, or 'all'.
  const saving = ref(null);
  const timedOut = ref(false);

  const pending = computed(() =>
    changes.value.filter(change => change.status === 'pending')
  );
  const working = computed(
    () => set.value?.status === 'working' && !timedOut.value
  );
  const failed = computed(
    () => set.value?.status === 'failed' || timedOut.value
  );

  const id = () => toValue(setId) ?? set.value?.id;
  const reasonFrom = caught =>
    caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');

  const apply = ({ data }) => {
    set.value = data.set;
    changes.value = data.changes;
    if (data.set.status === 'failed') {
      error.value = data.set.error || t('AI_AGENT.DRAFTING.FAILED');
    }
  };

  const load = async () => {
    loading.value = true;
    error.value = '';
    try {
      apply(await aiAgentAPI.changeSet(id()));
    } catch (caught) {
      error.value = reasonFrom(caught);
    } finally {
      loading.value = false;
    }
  };

  let timer = null;
  // Goes up each time polling starts or stops, so an answer that comes after a stop is left out.
  let pollRun = 0;
  const stopPolling = () => {
    pollRun += 1;
    clearTimeout(timer);
  };

  let isClosed = false;
  const poll = (intervalMs, limitMs = Infinity) => {
    stopPolling();
    // A request can come back after the page or dialog that sent it has closed.
    if (isClosed) return;
    timedOut.value = false;
    const thisRun = pollRun;
    let waited = 0;
    const check = async () => {
      waited += intervalMs;
      try {
        const answer = await aiAgentAPI.changeSet(id());
        if (thisRun !== pollRun) return;
        apply(answer);
      } catch (caught) {
        if (thisRun !== pollRun) return;
        // The set is gone. Anything else is a hiccup, so the next check tries again.
        if (caught?.response?.status === HTTP_NOT_FOUND) {
          error.value = reasonFrom(caught);
          return;
        }
      }
      if (set.value && set.value.status !== 'working') return;
      if (waited >= limitMs) {
        timedOut.value = true;
        error.value = t('AI_AGENT.DRAFTING.FAILED');
        return;
      }
      timer = setTimeout(check, intervalMs);
    };
    timer = setTimeout(check, intervalMs);
  };

  // Takes a set that was just started and waits for its drafts.
  const follow = (started, intervalMs, limitMs) => {
    set.value = started;
    changes.value = [];
    changeErrors.value = {};
    error.value = '';
    poll(intervalMs, limitMs);
  };

  // The open Train page and the menu badges show what was just kept.
  const announceKeep = () => {
    trainChanged.value += 1;
    reloadNeeds();
  };

  // Runs one keep or drop at a time. Answers whether it worked.
  const decide = async (change, request) => {
    if (saving.value) return false;
    saving.value = change.id;
    const { [change.id]: _, ...otherErrors } = changeErrors.value;
    changeErrors.value = otherErrors;
    try {
      apply(await request());
      return true;
    } catch (caught) {
      changeErrors.value = { ...otherErrors, [change.id]: reasonFrom(caught) };
      return false;
    } finally {
      saving.value = null;
    }
  };

  // `value` is the person's edited version of the draft.
  const keep = async (change, value) => {
    const kept = await decide(change, () =>
      aiAgentAPI.keepChange(change.id, { section: change.section, value })
    );
    if (kept) announceKeep();
    return kept;
  };

  const drop = change => decide(change, () => aiAgentAPI.dropChange(change.id));

  // Keeping a set skips the drafts that can't go in and says why on each one.
  const decideAll = async request => {
    if (saving.value) return null;
    saving.value = 'all';
    error.value = '';
    changeErrors.value = {};
    try {
      const answer = await request();
      apply(answer);
      changeErrors.value = Object.fromEntries(
        (answer.data.failed ?? []).map(failure => [failure.id, failure.error])
      );
      return answer.data;
    } catch (caught) {
      error.value = reasonFrom(caught);
      return null;
    } finally {
      saving.value = null;
    }
  };

  const keepAll = async () => {
    const answer = await decideAll(() => aiAgentAPI.keepChangeSet(id()));
    if (answer?.kept) announceKeep();
  };

  const dropAll = () => decideAll(() => aiAgentAPI.dropChangeSet(id()));

  onBeforeUnmount(() => {
    isClosed = true;
    stopPolling();
  });

  return {
    set,
    changes,
    pending,
    working,
    failed,
    loading,
    error,
    changeErrors,
    saving,
    load,
    poll,
    follow,
    stopPolling,
    keep,
    drop,
    keepAll,
    dropAll,
  };
}
