import { onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { SETUP_POLL_MS } from '../constants/drafting';

// The one-button setup: how far it is, and what the agent looks like so far. It runs on the server, so leaving the
// page doesn't stop it.
export function useAutoSetup({ onLearning, onEnd }) {
  const { t } = useI18n();
  const setup = ref(null);
  const profile = ref(null);
  const usage = ref(null);
  const isLoading = ref(true);
  const isStarting = ref(false);
  const error = ref('');

  let timer = null;
  let isGone = false;
  const show = data => {
    const before = setup.value;
    setup.value = data.setup;
    profile.value = data.agent;
    const isWorking = data.setup?.status === 'working';
    if (isWorking && data.setup.stage === 'learning') {
      if (before?.stage !== 'learning') onLearning();
    }
    if (before?.status === 'working' && !isWorking) onEnd();
    return isWorking;
  };

  const load = async () => {
    clearTimeout(timer);
    let isWorking = setup.value?.status === 'working';
    try {
      isWorking = show((await aiAgentAPI.autoSetup()).data);
    } catch {
      // While it works this is a hiccup, so the next check tries again. Before that, the start screen works without it.
    } finally {
      isLoading.value = false;
    }
    if (isWorking && !isGone) timer = setTimeout(load, SETUP_POLL_MS);
  };

  const loadUsage = async () => {
    try {
      usage.value = (await aiAgentAPI.aiUsage()).data;
    } catch {
      // Only the count is missing; the agent still checks the limit.
      usage.value = null;
    }
  };

  const start = async includeConversations => {
    isStarting.value = true;
    error.value = '';
    try {
      show((await aiAgentAPI.startSetup({ includeConversations })).data);
      if (!isGone) timer = setTimeout(load, SETUP_POLL_MS);
      loadUsage();
      return true;
    } catch (caught) {
      error.value =
        caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');
      return false;
    } finally {
      isStarting.value = false;
    }
  };

  onBeforeUnmount(() => {
    isGone = true;
    clearTimeout(timer);
  });

  return {
    setup,
    profile,
    usage,
    isLoading,
    isStarting,
    error,
    load,
    loadUsage,
    start,
  };
}
