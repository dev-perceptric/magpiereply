import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { emitter } from 'shared/helpers/mitt';

const AI_AGENT_ROUTE = 'ai_agent_';
const ICON = 'i-lucide-sparkles';

// Ask AI on the AI Agent pages: the words typed in the bar as a request, or the plain command.
// These are two sources, since one source carries either a search or commands.
export function useAskAiCommands() {
  const { t } = useI18n();
  const route = useRoute();

  const isOnAiAgent = () => !!route.name?.startsWith(AI_AGENT_ROUTE);
  const openAskAi = payload => emitter.emit(BUS_EVENTS.OPEN_ASK_AI, payload);

  const search = ({ text }) => {
    if (!isOnAiAgent()) return [];
    return [
      {
        id: 'ask_ai_request',
        title: t('COMMAND_BAR.ASK_AI_REQUEST', { text }),
        section: t('COMMAND_BAR.SECTIONS.AI_AGENT'),
        icon: ICON,
        run: () => openAskAi({ request: text }),
      },
    ];
  };

  const askAiCommands = () => {
    if (!isOnAiAgent()) return [];
    return [
      {
        id: 'ask_ai',
        title: t('COMMAND_BAR.ASK_AI'),
        section: t('COMMAND_BAR.SECTIONS.AI_AGENT'),
        icon: ICON,
        run: () => openAskAi({}),
      },
    ];
  };

  return {
    askAiCommands,
    askAiSources: [
      { id: 'ask_ai_search', minQuery: 3, search },
      { id: 'ask_ai_commands', commands: askAiCommands },
    ],
  };
}
