import { computed } from 'vue';
import { ICON_SPARKLES } from 'dashboard/helper/commandbar/icons';
import { useAskAiCommands } from 'dashboard/modules/command-bar/composables/useAskAiCommands';

// The plain Ask AI command for ninja-keys, which most people still have until command_bar_v2 ships.
export function useAskAiHotKeys() {
  const { askAiCommands } = useAskAiCommands();

  const askAiHotKeys = computed(() =>
    askAiCommands().map(({ id, title, section, run }) => ({
      id,
      title,
      section,
      icon: ICON_SPARKLES,
      handler: run,
    }))
  );

  return { askAiHotKeys };
}
