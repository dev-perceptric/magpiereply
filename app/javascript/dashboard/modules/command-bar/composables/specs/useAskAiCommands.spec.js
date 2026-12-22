import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { emitter } from 'shared/helpers/mitt';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { useAskAiCommands } from '../useAskAiCommands';

vi.mock('vue-i18n');
vi.mock('vue-router');
vi.mock('shared/helpers/mitt', () => ({ emitter: { emit: vi.fn() } }));

describe('useAskAiCommands', () => {
  let route;
  const sourceById = id =>
    useAskAiCommands().askAiSources.find(source => source.id === id);

  beforeEach(() => {
    vi.clearAllMocks();
    route = reactive({ name: 'ai_agent_guidance' });
    useRoute.mockReturnValue(route);
    useI18n.mockReturnValue({
      t: (key, values) => (values ? `${key} ${values.text}` : key),
    });
  });

  it('gives a search source and a command source', () => {
    const sources = useAskAiCommands().askAiSources;
    expect(sources.map(source => source.id)).toEqual([
      'ask_ai_search',
      'ask_ai_commands',
    ]);
    expect(sources[0].minQuery).toBe(3);
    expect(sources[0].commands).toBeUndefined();
    expect(sources[1].search).toBeUndefined();
  });

  it('offers Ask AI only on AI Agent pages', () => {
    const search = sourceById('ask_ai_search');
    const commands = sourceById('ask_ai_commands');
    expect(search.search({ text: 'refunds' })).toHaveLength(1);
    expect(commands.commands()).toHaveLength(1);
    route.name = 'inbox_dashboard';
    expect(search.search({ text: 'refunds' })).toEqual([]);
    expect(commands.commands()).toEqual([]);
    route.name = undefined;
    expect(commands.commands()).toEqual([]);
  });

  it('opens the dialog with the typed words', () => {
    const [item] = sourceById('ask_ai_search').search({ text: 'be warmer' });
    expect(item.title).toContain('be warmer');
    expect(item.icon).toBe('i-lucide-sparkles');
    item.run();
    expect(emitter.emit).toHaveBeenCalledWith(BUS_EVENTS.OPEN_ASK_AI, {
      request: 'be warmer',
    });
  });

  it('the plain command opens it empty', () => {
    sourceById('ask_ai_commands').commands()[0].run();
    expect(emitter.emit).toHaveBeenCalledWith(BUS_EVENTS.OPEN_ASK_AI, {});
  });
});
