import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';

// One Train section: the draft being edited, the live copy, and a save that runs one at a time.
// A page that edits a copy of its own passes `flush`: what a publish runs first, in place of saving the draft.
export function useTrainSection(section, { flush } = {}) {
  const { t } = useI18n();
  const { reloadNeeds, published, trainChanged, onBeforePublish, saveState } =
    inject('aiAgent');
  // Shows Saving, Saved or Not saved beside the page title.
  const report = state => {
    if (saveState) saveState.value = state;
  };

  const draft = ref(null);
  const live = ref(null);
  const unpublished = ref(false);
  const loading = ref(true);
  const saving = ref(false);
  const error = ref('');
  // Extra lists some sections answer with, such as the customer fields.
  const fields = ref([]);
  const customFields = ref([]);
  // Whether the account has companies on, so company fields can be read.
  const companiesEnabled = ref(false);
  // Teams of this account, for the sections that hand a chat to one.
  const teams = ref([]);
  // What the checker found wrong, by procedure id (the procedures section only).
  const problems = ref({});

  let updatedAt = null;
  // The value as the server last had it; only a different value gets sent.
  let savedCopy = JSON.stringify(null);
  let newest = null;

  const failure = caught =>
    caught?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');

  const apply = ({ data }, { keepDraft }) => {
    live.value = data.live.value;
    unpublished.value = data.unpublished;
    fields.value = data.fields ?? [];
    customFields.value = data.custom_fields ?? [];
    companiesEnabled.value = data.companies_enabled ?? false;
    teams.value = data.teams ?? [];
    problems.value = data.problems ?? {};
    // A kept draft stays tied to the version it came from, so a save made after someone else's still gets a 409.
    if (keepDraft) return;
    updatedAt = data.draft.updated_at;
    draft.value = data.draft.value;
    savedCopy = JSON.stringify(data.draft.value);
  };

  const fetchSection = async ({ keepDraft = false } = {}) => {
    error.value = '';
    try {
      apply(await aiAgentAPI.trainSection(section), { keepDraft });
    } catch (caught) {
      error.value = failure(caught);
    } finally {
      loading.value = false;
    }
  };

  const load = () => fetchSection();

  // Sends the newest value if the server doesn't already have it. Answers whether the server now has it.
  const saveOnce = async () => {
    const sending = JSON.stringify(newest);
    if (sending === savedCopy) return true;
    saving.value = true;
    report('saving');
    try {
      const { data } = await aiAgentAPI.updateTrainSection(
        section,
        newest,
        updatedAt
      );
      savedCopy = sending;
      updatedAt = data.draft.updated_at;
      live.value = data.live.value;
      unpublished.value = data.unpublished;
      error.value = '';
      report('saved');
      reloadNeeds();
      return true;
    } catch (caught) {
      error.value = failure(caught);
      report('error');
      // Nothing newer is waiting, so go back to what the server accepted.
      if (JSON.stringify(newest) === sending) {
        draft.value = JSON.parse(savedCopy);
      }
      return false;
    } finally {
      saving.value = false;
    }
  };

  // One save at a time: a save asked for while another runs waits for it, then sends the newest value.
  let queue = Promise.resolve(true);
  const save = value => {
    newest = value;
    draft.value = value;
    queue = queue.then(saveOnce);
    return queue;
  };

  const discardError = () => {
    error.value = '';
  };

  // After a publish only the live copy is fetched again, so the form keeps what was typed.
  watch(published, () => fetchSection({ keepDraft: true }));

  // A kept AI draft is already in the server's copy. Wait for the save under way, so it isn't lost,
  // and keep showing why that save failed if it did.
  watch(
    () => trainChanged?.value,
    async () => {
      const saved = await queue;
      const reason = error.value;
      await fetchSection();
      if (!saved && reason) error.value = reason;
    }
  );

  let stopFlushing = () => {};
  onMounted(() => {
    stopFlushing = onBeforePublish(flush ?? (() => save(draft.value)));
    load();
  });
  onBeforeUnmount(() => stopFlushing());

  return {
    draft,
    live,
    unpublished,
    fields,
    customFields,
    companiesEnabled,
    teams,
    problems,
    loading,
    saving,
    error,
    load,
    save,
    discardError,
  };
}
