import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { emitter } from 'shared/helpers/mitt';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { useAskAiHotKeys } from '../useAskAiHotKeys';

vi.mock('vue-i18n');
vi.mock('vue-router');
vi.mock('shared/helpers/mitt', () => ({ emitter: { emit: vi.fn() } }));

describe('useAskAiHotKeys', () => {
  it('offers Ask AI on the AI Agent pages, and opens it', () => {
    const route = reactive({ name: 'ai_agent_guidance' });
    useRoute.mockReturnValue(route);
    useI18n.mockReturnValue({ t: key => key });
    const { askAiHotKeys } = useAskAiHotKeys();

    const [action] = askAiHotKeys.value;
    expect(action.title).toBe('COMMAND_BAR.ASK_AI');
    expect(action.icon).toContain('<svg');
    action.handler();
    expect(emitter.emit).toHaveBeenCalledWith(BUS_EVENTS.OPEN_ASK_AI, {});

    route.name = 'home';
    expect(askAiHotKeys.value).toEqual([]);
  });
});
