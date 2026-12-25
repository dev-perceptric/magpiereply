import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { useVoiceDraft } from '../composables/useVoiceDraft';
import { voiceAgent, voiceDraft } from './voiceFixture';

withFullI18n();

vi.mock('dashboard/api/voiceAgents', () => ({
  default: { agent: vi.fn(), saveAgent: vi.fn() },
}));

const open = async (agentId = ref(3)) => {
  voiceAgentsAPI.agent.mockImplementation(async id => ({
    data: { agent: voiceAgent({ id }), draft: voiceDraft(), updated_at: 't0' },
  }));
  let editor;
  mount({
    template: '<div />',
    setup() {
      editor = useVoiceDraft(agentId);
    },
  });
  editor.load();
  await flushPromises();
  return editor;
};

describe('useVoiceDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    let version = 0;
    voiceAgentsAPI.saveAgent.mockImplementation(async id => {
      version += 1;
      return { data: { agent: voiceAgent({ id }), updated_at: `t${version}` } };
    });
  });
  afterEach(() => vi.useRealTimers());

  it('saves once after typing stops, from the version it last saw', async () => {
    const editor = await open();
    editor.draft.value.name = 'M';
    await vi.advanceTimersByTimeAsync(300);
    editor.draft.value.name = 'Max';
    await vi.advanceTimersByTimeAsync(700);
    editor.draft.value.name = 'Maxine';
    await vi.advanceTimersByTimeAsync(700);
    expect(
      voiceAgentsAPI.saveAgent.mock.calls.map(([, { draft, updatedAt }]) => [
        draft.name,
        updatedAt,
      ])
    ).toEqual([
      ['Max', 't0'],
      ['Maxine', 't1'],
    ]);
    expect(editor.saveState.value).toBe('saved');
  });

  it('keeps what was typed when a save fails, and tries again', async () => {
    const editor = await open();
    voiceAgentsAPI.saveAgent.mockRejectedValueOnce({
      response: { data: { error: 'Add the name.' } },
    });
    editor.draft.value.name = '';
    expect(await editor.save()).toBe(false);
    expect(editor.error.value).toBe('Add the name.');
    expect(editor.draft.value.name).toBe('');
    editor.draft.value.name = 'Max';
    expect(await editor.save()).toBe(true);
    expect(editor.error.value).toBe('');
  });

  it('saves the last change before opening another agent', async () => {
    const agentId = ref(3);
    const editor = await open(agentId);
    editor.draft.value.name = 'Max';
    agentId.value = 4;
    await flushPromises();
    expect(voiceAgentsAPI.saveAgent.mock.calls[0][0]).toBe(3);
    expect(editor.agent.value.id).toBe(4);
    expect(voiceAgentsAPI.saveAgent).toHaveBeenCalledTimes(1);
  });
});
