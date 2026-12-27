import { computed, inject, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { ANSWERS_POLL_MS } from '../constants/drafting';

// What customers ask, what Magpie can answer, and the questions only the team can settle. The Answers page and the
// setup share it.
export function useAnswers() {
  const { t } = useI18n();
  const { reloadNeeds } = inject('aiAgent');

  const run = ref(null);
  const answers = ref([]);
  const isLoading = ref(true);
  const error = ref('');
  const reasonFrom = caught =>
    caught?.response?.data?.error || t('AI_AGENT.ANSWERS.ERROR');

  const isSearching = computed(() => run.value?.status === 'working');
  const problem = computed(
    () => error.value || (run.value?.status === 'failed' ? run.value.error : '')
  );

  const ofKind = (...kinds) =>
    answers.value.filter(answer => kinds.includes(answer.kind));
  const known = computed(() => ofKind('found', 'answered'));
  const live = computed(() => ofKind('live'));
  const asking = computed(() => answers.value.filter(answer => answer.ask));
  const missing = computed(() =>
    ofKind('conflict', 'missing', 'skipped').filter(answer => !answer.ask)
  );
  // Live lookups depend on connectors, so they'd make this number look better than it is.
  const total = computed(() => answers.value.length - live.value.length);
  const share = computed(() =>
    total.value ? Math.round((known.value.length / total.value) * 100) : 0
  );

  let timer = null;
  let isGone = false;
  // What to say in place of "Answer saved", when only part of it worked.
  const notice = ref('');
  const show = ({ data }) => {
    notice.value = data.notice ?? '';
    run.value = data.run;
    answers.value = data.answers;
  };
  const load = async () => {
    clearTimeout(timer);
    const wasSearching = isSearching.value;
    try {
      show(await aiAgentAPI.answers());
      error.value = '';
    } catch (caught) {
      error.value = reasonFrom(caught);
    } finally {
      isLoading.value = false;
    }
    if (wasSearching && !isSearching.value) reloadNeeds();
    if (isSearching.value && !isGone) timer = setTimeout(load, ANSWERS_POLL_MS);
  };

  const isStarting = ref(false);
  const search = async includeConversations => {
    isStarting.value = true;
    error.value = '';
    try {
      show(await aiAgentAPI.searchAnswers({ includeConversations }));
      if (!isGone) timer = setTimeout(load, ANSWERS_POLL_MS);
    } catch (caught) {
      error.value = reasonFrom(caught);
    } finally {
      isStarting.value = false;
    }
  };

  const isSaving = ref(false);
  const settle = async request => {
    isSaving.value = true;
    try {
      show(await request());
      reloadNeeds();
      return true;
    } catch (caught) {
      useAlert(reasonFrom(caught));
      return false;
    } finally {
      isSaving.value = false;
    }
  };
  const save = async (answer, text, { test = false, done } = {}) => {
    notice.value = '';
    const request = () => aiAgentAPI.answerQuestion(answer.id, text, { test });
    if (await settle(request)) {
      useAlert(notice.value || t('AI_AGENT.ANSWERS.SAVED'));
      done?.();
    }
  };
  const skip = answer => settle(() => aiAgentAPI.skipQuestion(answer.id));

  onBeforeUnmount(() => {
    isGone = true;
    clearTimeout(timer);
  });

  return {
    run,
    isLoading,
    isSearching,
    isStarting,
    isSaving,
    problem,
    known,
    live,
    asking,
    missing,
    total,
    share,
    load,
    search,
    save,
    skip,
  };
}
