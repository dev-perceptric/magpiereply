import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import AgentSwitcher from '../components/AgentSwitcher.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';
import Agents from '../pages/Agents.vue';
import { voiceAgent } from './voiceFixture';

withFullI18n();

const push = vi.fn();
vi.mock('vue-router', async original => ({
  ...(await original()),
  useRoute: () => ({ params: { agentId: '3' } }),
  useRouter: () => ({ push }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({ default: { show: vi.fn() } }));
vi.mock('dashboard/api/voiceAgents', () => ({
  default: { overview: vi.fn(), createAgent: vi.fn(), deleteAgent: vi.fn() },
}));

const overview = (status, agents = []) =>
  voiceAgentsAPI.overview.mockResolvedValue({
    data: { status, agents, numbers: [] },
  });
const open = async component => {
  const wrapper = mount(component, {
    global: {
      stubs: {
        RouterLink: { template: '<a><slot /></a>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
      directives: { tooltip: () => {} },
    },
  });
  await flushPromises();
  return wrapper;
};
const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text() === text);

beforeEach(() => {
  vi.clearAllMocks();
  useVoiceAgents().status.value = null;
  aiAgentAPI.show.mockResolvedValue({
    data: { inboxes: [{ inbox_id: 1, mode: 'auto' }] },
  });
});

describe('Agents', () => {
  it('lists the chat agent and every voice agent with its state', async () => {
    overview('ready', [
      voiceAgent(),
      voiceAgent({
        id: 4,
        name: 'Max',
        published_at: '2026-12-25T00:00:00Z',
        unpublished: false,
        numbers: [{ number: '+14155550199' }],
        calls: 12,
      }),
    ]);
    const wrapper = await open(Agents);
    const rows = wrapper.findAll('[data-test="agent"]').map(r => r.text());
    expect(rows[0]).toMatch(/Support chat.*Live/);
    expect(rows[1]).toMatch(/Riley.*No phone number.*Not live/);
    expect(rows[2]).toMatch(/Max.*\+14155550199.*12 calls this month.*Live/);
  });

  it('creates an agent for a job and opens it', async () => {
    overview('ready');
    voiceAgentsAPI.createAgent.mockResolvedValue({
      data: { agent: voiceAgent({ id: 8 }) },
    });
    const wrapper = await open(Agents);
    await button(wrapper, 'New voice agent').trigger('click');
    await flushPromises();
    await wrapper.find('#new-agent-name').setValue('Riley');
    await wrapper.find('input[value="after_hours"]').setValue(true);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(voiceAgentsAPI.createAgent).toHaveBeenCalledWith({
      name: 'Riley',
      job: 'after_hours',
      timezone: expect.any(String),
    });
    expect(push).toHaveBeenCalledWith({
      name: 'ai_agent_voice_agent',
      params: { agentId: 8 },
    });
  });

  it('says when calls only take messages, with a way to more credits', async () => {
    voiceAgentsAPI.overview.mockResolvedValue({
      data: {
        status: 'ready',
        limited: true,
        agents: [voiceAgent()],
        numbers: [],
      },
    });
    const wrapper = await open(Agents);
    expect(wrapper.text()).toContain('voice agents only take messages');
    await button(wrapper, 'Get more credits').trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'billing_settings_index' });
  });

  it('shows nothing about voice where it is off', async () => {
    overview('not_enabled');
    const wrapper = await open(Agents);
    expect(button(wrapper, 'New voice agent')).toBeUndefined();
    expect((await open(AgentSwitcher)).find('button').exists()).toBe(false);
  });
});

describe('AgentSwitcher', () => {
  it('names the agent on screen and moves to another', async () => {
    overview('ready', [voiceAgent(), voiceAgent({ id: 4, name: 'Max' })]);
    const wrapper = await open(AgentSwitcher);
    expect(wrapper.find('button').text()).toBe('Riley');
    await wrapper.find('button').trigger('click');
    await button(wrapper, 'Max').trigger('click');
    expect(push).toHaveBeenCalledWith({
      name: 'ai_agent_voice_agent',
      params: { agentId: '4' },
    });
  });
});
