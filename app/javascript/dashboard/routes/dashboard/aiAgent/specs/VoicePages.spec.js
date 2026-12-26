import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import VoiceAgent from '../pages/voice/VoiceAgent.vue';
import VoiceCalls from '../pages/voice/VoiceCalls.vue';
import VoiceConnectors from '../pages/voice/VoiceConnectors.vue';
import VoiceContent from '../pages/voice/VoiceContent.vue';
import VoiceLanguages from '../pages/voice/VoiceLanguages.vue';
import VoiceLibrary from '../pages/voice/VoiceLibrary.vue';
import VoiceNumbers from '../pages/voice/VoiceNumbers.vue';
import VoiceSettings from '../pages/voice/VoiceSettings.vue';
import VoiceTransfers from '../pages/voice/VoiceTransfers.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';
import { menuSelect, pickOption } from './menuSelect';
import { voiceAgent, voicePage } from './voiceFixture';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('vue-router', async original => ({
  ...(await original()),
  useRoute: () => ({ name: 'ai_agent_voice_agent', params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('dashboard/api/voiceAgents', () => ({
  default: {
    overview: vi.fn(),
    calls: vi.fn(),
    addNumber: vi.fn(),
    addTwilioNumber: vi.fn(),
    assignNumber: vi.fn(),
    releaseNumber: vi.fn(),
  },
}));

const button = (wrapper, name) =>
  wrapper
    .findAll('button')
    .find(
      item => item.text() === name || item.attributes('aria-label') === name
    );

let wrapper;
const open = (component, change) => {
  const { page, mountOptions } = voicePage(change);
  wrapper = mount(component, mountOptions);
  return page;
};
beforeEach(() => vi.clearAllMocks());
afterEach(() => wrapper?.unmount());

describe('voice pages', () => {
  it('Agent edits the draft in place', async () => {
    const { draft } = open(VoiceAgent);
    await wrapper.find('#voice-name').setValue('Max');
    await wrapper.find('#voice-instructions').setValue('Be kind.');
    expect(draft.value).toMatchObject({
      name: 'Max',
      instructions: 'Be kind.',
    });
  });

  it("Voice starts in the agent's language, narrows and selects", async () => {
    const { draft } = open(VoiceLibrary);
    expect(wrapper.findAll('[data-test="voice"]')).toHaveLength(2);
    await wrapper.find('input[type="search"]').setValue('australian');
    await button(wrapper, 'Select: Arlo').trigger('click');
    expect(draft.value.voice).toBe('v3');
  });

  it('Languages adds one with its own region, and stops at the limit', async () => {
    const { draft } = open(VoiceLanguages);
    await pickOption(menuSelect(wrapper, 'Add language'), 'es');
    expect(draft.value.languages).toEqual(['en', 'es']);
    await pickOption(menuSelect(wrapper, 'region-es'), 'es-MX');
    expect(draft.value.language_settings.es).toEqual({
      region: 'es-MX',
      voice: '',
      greeting: '',
    });
    expect(
      wrapper.find('[data-select="Add language"] button').attributes('disabled')
    ).toBeDefined();
  });

  it('uses the shared answers until they are switched off', async () => {
    const { draft } = open(VoiceContent);
    await wrapper.find('[role="switch"]').trigger('click');
    expect(draft.value.shared_answers).toBe(false);
  });

  it('Content adds an item only once it is complete', async () => {
    const { draft } = open(VoiceContent);
    await button(wrapper, 'New: Facts and answers').trigger('click');
    await flushPromises();
    await wrapper.find('form input').setValue('Returns');
    await wrapper.find('form').trigger('submit');
    expect(draft.value.content).toEqual([]);
    await wrapper.find('form textarea').setValue('Within 30 days.');
    await wrapper.find('form').trigger('submit');
    expect(draft.value.content).toEqual([
      {
        id: expect.any(String),
        title: 'Returns',
        body: 'Within 30 days.',
      },
    ]);
  });

  it('Transfers takes full phone numbers only', async () => {
    const { draft } = open(VoiceTransfers);
    await button(wrapper, 'New: Contacts').trigger('click');
    await flushPromises();
    const [name, number] = wrapper.findAll('form input');
    await name.setValue('Desk');
    await wrapper.find('form textarea').setValue('Billing');
    await number.setValue('555 0100');
    await wrapper.find('form').trigger('submit');
    expect(draft.value.transfers).toEqual([]);
    await number.setValue('+14155550100');
    await wrapper.find('form').trigger('submit');
    expect(draft.value.transfers[0].number).toBe('+14155550100');
  });

  it("Call settings clears a temperature the picked model doesn't take", async () => {
    const { draft } = open(VoiceSettings);
    await pickOption(menuSelect(wrapper, 'model'), 'm2');
    expect(draft.value.model).toMatchObject({ id: 'm2', temperature: null });
  });

  it('Connectors turns on verified callers', async () => {
    const { draft } = open(VoiceConnectors);
    await wrapper.find('[role="switch"]').trigger('click');
    expect(draft.value.account_access).toBe(true);
  });

  it('Phone numbers adds one and picks its agent', async () => {
    voiceAgentsAPI.overview.mockResolvedValue({
      data: {
        status: 'ready',
        agents: [voiceAgent()],
        numbers: [
          { id: 5, number: '+14155550199', label: 'Main', agent_id: null },
        ],
      },
    });
    await useVoiceAgents().load();
    open(VoiceNumbers);
    await pickOption(menuSelect(wrapper.find('[data-test="number"]')), 3);
    await flushPromises();
    expect(voiceAgentsAPI.assignNumber).toHaveBeenCalledWith(5, 3);

    await button(wrapper, 'New').trigger('click');
    await button(wrapper, 'New US number').trigger('click');
    await flushPromises();
    await wrapper.find('#number-label').setValue('Second line');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(voiceAgentsAPI.addNumber).toHaveBeenCalledWith('Second line');
    expect(wrapper.find('#number-form').exists()).toBe(false);
  });

  it('Calls lists how each one ended', async () => {
    voiceAgentsAPI.calls.mockResolvedValue({
      data: {
        calls: [
          {
            id: 9,
            from: '+14155550123',
            started_at: '2026-12-25T10:00:00Z',
            seconds: 94,
            outcome: 'message',
            summary: 'Asked about an order.',
          },
        ],
      },
    });
    open(VoiceCalls);
    await flushPromises();
    const row = wrapper.find('[data-test="call"]').text();
    expect(row).toContain('+14155550123');
    expect(row).toContain('Message');
    expect(row).toContain('01:34');
  });
});
