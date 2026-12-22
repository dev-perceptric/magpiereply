import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useChangeSet } from './useChangeSet';

// Asks Magpie for drafts, then follows the set it starts. Also holds what's left of the month's AI requests.
export function useAiRequest({ intervalMs, limitMs }) {
  const { t } = useI18n();
  const review = useChangeSet();

  const usage = ref(null);
  const isStarting = ref(false);
  const startError = ref('');
  const problem = computed(() => startError.value || review.error.value);

  const loadUsage = async () => {
    try {
      const { data } = await aiAgentAPI.aiUsage();
      usage.value = data;
    } catch {
      // Only the count is missing; the agent still checks the limit.
      usage.value = null;
    }
  };

  // `request` is the API call that answers with the new set.
  const start = async request => {
    isStarting.value = true;
    startError.value = '';
    try {
      const { data } = await request();
      review.follow(data.set, intervalMs, limitMs);
      loadUsage();
    } catch (caught) {
      startError.value =
        caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');
    } finally {
      isStarting.value = false;
    }
  };

  onMounted(loadUsage);

  return { ...review, usage, isStarting, problem, start };
}
