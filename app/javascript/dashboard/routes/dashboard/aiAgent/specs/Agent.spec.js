import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Agent from '../pages/Agent.vue';
import LevelMeter from '../components/LevelMeter.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    mcpKeys: vi.fn().mockResolvedValue({ data: { keys: [] } }),
  },
}));

const BASICS = { name: 'Magpie', tone: 'neutral', length: 'standard' };
const AGENT = {
  persona: '',
  company_summary: '',
  effort: 'low',
  max_steps: 6,
  moderation: 'off',
  message_review: false,
  tool_review: false,
};
const reply = value => ({
  data: {
    draft: { value, updated_at: 't1' },
    live: { value, updated_at: 't0' },
    unpublished: false,
  },
});

const mountPage = async () => {
  const values = { basics: BASICS, agent: AGENT };
  aiAgentAPI.trainSection.mockImplementation(async section =>
    reply(values[section])
  );
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, value) =>
    reply(value)
  );
  const wrapper = mount(Agent, {
    attachTo: document.body,
    global: {
      stubs: { TeleportWithDirection: { template: '<div><slot /></div>' } },
      provide: {
        aiAgent: {
          published: ref(0),
          reloadNeeds: vi.fn(),
          onBeforePublish: () => () => {},
        },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const choice = (wrapper, text) =>
  wrapper.findAll('button[aria-pressed]').find(b => b.text().includes(text));

describe('Agent page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads the basics and agent sections', async () => {
    await mountPage();
    expect(aiAgentAPI.trainSection).toHaveBeenCalledWith('basics');
    expect(aiAgentAPI.trainSection).toHaveBeenCalledWith('agent');
  });

  it('ends with the keys for connecting an AI app', async () => {
    const wrapper = await mountPage();
    expect(wrapper.findAll('h2').at(-1).text()).toBe('Connect an AI app');
  });

  it('saves the effort picked', async () => {
    const wrapper = await mountPage();
    await choice(wrapper, 'High').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, effort: 'high' },
      't1'
    );
  });

  it('shows the extra cost of Medium and High', async () => {
    const wrapper = await mountPage();
    expect(choice(wrapper, 'Medium').text()).toContain(
      'About $0.0005 more a turn'
    );
    expect(choice(wrapper, 'High').text()).toContain(
      'About $0.002 more a turn'
    );
    expect(choice(wrapper, 'Low').text()).not.toContain('more a turn');
  });

  it('draws a level meter on each effort choice', async () => {
    const wrapper = await mountPage();
    expect(
      wrapper.findAllComponents(LevelMeter).map(m => m.props('level'))
    ).toEqual([1, 2, 3]);
  });

  it('clamps max steps to 10', async () => {
    const wrapper = await mountPage();
    const input = wrapper.find('input[type="number"]');
    await input.setValue('12');
    await input.trigger('change');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, max_steps: 10 },
      't1'
    );
  });

  it('clamps max steps to 2', async () => {
    const wrapper = await mountPage();
    const input = wrapper.find('input[type="number"]');
    await input.setValue('0');
    await input.trigger('change');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, max_steps: 2 },
      't1'
    );
  });

  it('reverts an empty max steps field and saves nothing', async () => {
    const wrapper = await mountPage();
    const input = wrapper.find('input[type="number"]');
    await input.setValue('');
    await input.trigger('change');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    expect(input.element.value).toBe('6');
  });

  it('marks the chosen effort as pressed in a plain group', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false);
    expect(wrapper.find('[role="group"]').exists()).toBe(true);
    expect(choice(wrapper, 'Low').attributes('aria-pressed')).toBe('true');
    expect(choice(wrapper, 'High').attributes('aria-pressed')).toBe('false');
  });

  it('keeps half-typed text in the other box when the draft changes', async () => {
    const wrapper = await mountPage();
    await wrapper.find('textarea#agent-company-summary').setValue('Half typed');
    await choice(wrapper, 'High').trigger('click');
    await flushPromises();
    expect(wrapper.find('textarea#agent-company-summary').element.value).toBe(
      'Half typed'
    );
  });

  it('saves moderation on', async () => {
    const wrapper = await mountPage();
    await wrapper.find('button[aria-label="Moderation"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, moderation: 'on' },
      't1'
    );
  });

  it('saves message review on', async () => {
    const wrapper = await mountPage();
    await wrapper.find('button[aria-label="Message review"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, message_review: true },
      't1'
    );
  });

  it('shows the cost of tool review', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain('About $0.001 more a turn');
    expect(wrapper.text()).toContain('About $0.0002 more a turn');
  });

  it('lists four models and no inputs for them', async () => {
    const wrapper = await mountPage();
    const models = wrapper.find('[data-test="agent-models"]');
    expect(models.findAll('li')).toHaveLength(4);
    expect(models.find('input, select, textarea').exists()).toBe(false);
    expect(models.text()).toContain('Claude Sonnet 5.5');
    expect(wrapper.text()).toContain(
      "MagpieReply picks these models. You don't need to change them."
    );
  });

  it('saves the persona on blur', async () => {
    const wrapper = await mountPage();
    const persona = wrapper.find('textarea#agent-persona');
    await persona.setValue('A calm, patient expert');
    await persona.trigger('blur');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, persona: 'A calm, patient expert' },
      't1'
    );
  });

  it('saves the company summary on blur and counts out of 1,000', async () => {
    const wrapper = await mountPage();
    const summary = wrapper.find('textarea#agent-company-summary');
    await summary.setValue('We sell kettles.');
    await summary.trigger('blur');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'agent',
      { ...AGENT, company_summary: 'We sell kettles.' },
      't1'
    );
    expect(wrapper.text()).toContain('/ 1000');
    expect(wrapper.text()).toContain('/ 500');
  });

  it('does not save an unchanged persona', async () => {
    const wrapper = await mountPage();
    await wrapper.find('textarea#agent-persona').trigger('blur');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
  });

  it('saves a name change through basics', async () => {
    const wrapper = await mountPage();
    const name = wrapper.find('input[aria-label="Name"], input');
    await name.setValue('Penny');
    await name.trigger('blur');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'basics',
      { ...BASICS, name: 'Penny' },
      't1'
    );
  });
});
