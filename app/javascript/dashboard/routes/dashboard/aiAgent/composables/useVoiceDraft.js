import { onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';

const SAVE_AFTER_MS = 700;

// One voice agent's draft. Pages change it in place, and it saves itself a moment after the last change.
export function useVoiceDraft(agentId) {
  const { t } = useI18n();
  const agent = ref(null);
  const draft = ref(null);
  const isLoading = ref(true);
  const isMissing = ref(false);
  const error = ref('');
  // 'idle', 'saving', 'saved' or 'error', shown beside the page title.
  const saveState = ref('idle');

  // The agent on screen, which stays put until its last change is saved.
  let id = null;
  let updatedAt = null;
  let savedCopy = null;
  let timer = null;

  const reasonFor = failure =>
    failure?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');

  // What's typed stays on screen when a save fails, so nobody has to write it twice.
  const saveOnce = async () => {
    const sending = JSON.stringify(draft.value);
    if (sending === savedCopy) return true;
    saveState.value = 'saving';
    try {
      const { data } = await voiceAgentsAPI.saveAgent(id, {
        draft: JSON.parse(sending),
        updatedAt,
      });
      savedCopy = sending;
      updatedAt = data.updated_at;
      agent.value = data.agent;
      error.value = '';
      saveState.value = 'saved';
      return true;
    } catch (failure) {
      error.value = reasonFor(failure);
      saveState.value = 'error';
      return false;
    }
  };

  // One save at a time. Answers whether the server has everything on screen.
  let queue = Promise.resolve(true);
  const save = () => {
    clearTimeout(timer);
    queue = queue.then(saveOnce);
    return queue;
  };

  const load = async () => {
    isLoading.value = true;
    error.value = '';
    saveState.value = 'idle';
    try {
      const { data } = await voiceAgentsAPI.agent(agentId.value);
      id = data.agent.id;
      updatedAt = data.updated_at;
      savedCopy = JSON.stringify(data.draft);
      agent.value = data.agent;
      draft.value = data.draft;
      isMissing.value = false;
    } catch {
      isMissing.value = true;
    } finally {
      isLoading.value = false;
    }
  };

  watch(
    draft,
    () => {
      if (JSON.stringify(draft.value) === savedCopy) return;
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_AFTER_MS);
    },
    { deep: true }
  );
  watch(agentId, async next => {
    if (!next) return;
    await save();
    load();
  });
  onBeforeUnmount(() => {
    if (draft.value) save();
  });

  return {
    agent,
    draft,
    isLoading,
    isMissing,
    error,
    saveState,
    load,
    save,
    reasonFor,
  };
}
