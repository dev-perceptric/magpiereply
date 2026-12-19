import { onMounted, ref } from 'vue';
import aiAgentAPI from 'dashboard/api/aiAgent';

// Loads the used / solved / handed-off numbers for one kind of item, once.
// A failed call leaves every row without a stat (shown as "--") and raises no alert.
export const useItemStats = kind => {
  const items = ref(null);

  const load = async () => {
    try {
      const { data } = await aiAgentAPI.itemStats(kind);
      items.value = data.items ?? {};
    } catch {
      items.value = null;
    }
  };

  // Items that were never used are absent from the answer.
  const statFor = id => {
    if (!items.value) return undefined;
    return items.value[id] ?? { used: 0, solved: null, handed_off: null };
  };

  onMounted(load);
  return { statFor };
};
