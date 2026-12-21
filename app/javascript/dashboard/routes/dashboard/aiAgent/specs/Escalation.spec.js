import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Escalation from '../pages/Escalation.vue';
import { statText } from './statText';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    itemStats: vi.fn(),
  },
}));

const reply = (value, updatedAt, extra = {}) => ({
  data: {
    draft: { value, updated_at: updatedAt },
    live: { value, updated_at: null },
    unpublished: false,
    ...extra,
  },
});

const urgency = {
  key: 'urgency',
  name: 'Urgency',
  description: '',
  purpose: 'escalation',
  values: [
    { name: 'Normal', description: '' },
    { name: 'Urgent', description: '' },
  ],
  enabled: true,
};
const TEAMS = [
  { id: 3, name: 'Billing' },
  { id: 4, name: 'Support' },
];

const rule = (over = {}) => ({
  id: 'r1',
  name: 'Urgent',
  enabled: true,
  conditions: [{ field: 'attribute:urgency', op: 'is', value: 'Urgent' }],
  action: { kind: 'hand_off', team_id: 3, priority: 'urgent' },
  ...over,
});

const mountPage = async (value = { rules: [], guidance: [] }, t = null) => {
  aiAgentAPI.trainSection.mockImplementation(async section => {
    if (section === 'attributes') return reply({ items: [urgency] }, 'a1');
    if (section === 'customer_data') {
      return reply({ enabled: ['country'] }, 'c1', {
        fields: [{ key: 'country', label: 'Country', description: '' }],
        custom_fields: [],
      });
    }
    return reply(value, t, { teams: TEAMS });
  });
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, saved) =>
    reply(saved, 't2')
  );
  const wrapper = mount(Escalation, {
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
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

describe('Escalation page', () => {
  let wrapper;
  const buttonByText = text =>
    wrapper.findAll('button').find(b => b.text() === text);
  const ruleRow = index => wrapper.findAll('[data-test="rule"]')[index];

  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });
  afterEach(() => wrapper?.unmount());

  it('loads stats for its kind once and shows them on the matching row', async () => {
    aiAgentAPI.itemStats.mockResolvedValue({
      data: {
        items: { r1: { used: 3, solved: 67, handed_off: 33 } },
        days: 28,
      },
    });
    wrapper = await mountPage({
      rules: [rule(), rule({ id: 'r2' })],
      guidance: [],
    });
    expect(aiAgentAPI.itemStats).toHaveBeenCalledTimes(1);
    expect(aiAgentAPI.itemStats).toHaveBeenCalledWith('rule');
    expect(statText(ruleRow(0))).toContain(
      'Used 3 · Solved 67% · Handed off 33%'
    );
    // An unused rule shows no stats line, so a new rule isn't a row of dashes.
    expect(statText(ruleRow(1))).not.toContain('Used');
  });

  it('leaves the stats line out when stats fail, without an alert', async () => {
    aiAgentAPI.itemStats.mockRejectedValue(new Error('down'));
    wrapper = await mountPage({ rules: [rule()], guidance: [] });
    expect(statText(ruleRow(0))).not.toContain('Used');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('builds a rule and saves it with the team id', async () => {
    wrapper = await mountPage();
    await buttonByText('New rule').trigger('click');
    await wrapper.find('input[aria-label="Name"]').setValue('Urgent');
    await wrapper
      .find('select[aria-label="Field"]')
      .setValue('attribute:urgency');
    await wrapper.find('select[aria-label="Value"]').setValue('Urgent');
    await wrapper.find('select[aria-label="Team"]').setValue(3);
    await wrapper.find('select[aria-label="Priority"]').setValue('urgent');
    await buttonByText('Save rule').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      {
        rules: [
          {
            id: expect.any(String),
            name: 'Urgent',
            enabled: true,
            conditions: [
              { field: 'attribute:urgency', op: 'is', value: 'Urgent' },
            ],
            action: { kind: 'hand_off', team_id: 3, priority: 'urgent' },
          },
        ],
        guidance: [],
      },
      null
    );
  });

  it('sends null for any team and the current priority', async () => {
    wrapper = await mountPage();
    await buttonByText('New rule').trigger('click');
    await wrapper.find('input[aria-label="Name"]').setValue('Canada');
    await wrapper
      .find('select[aria-label="Field"]')
      .setValue('customer:country');
    await wrapper.find('input[aria-label="Value"]').setValue('Canada');
    await buttonByText('Save rule').trigger('click');
    await flushPromises();
    const [, saved] = aiAgentAPI.updateTrainSection.mock.calls[0];
    expect(saved.rules[0].action).toEqual({
      kind: 'hand_off',
      team_id: null,
      priority: null,
    });
  });

  it('describes a rule as a sentence', async () => {
    wrapper = await mountPage({ rules: [rule()], guidance: [] }, 't1');
    expect(statText(ruleRow(0))).toContain(
      'When Urgency is Urgent, hand to Billing as Urgent'
    );
  });

  it('describes channel and stay-out rules', async () => {
    wrapper = await mountPage(
      {
        rules: [
          rule({
            conditions: [
              { field: 'channel', op: 'is', value: 'Channel::Email' },
              { field: 'customer:country', op: 'is_not', value: 'Canada' },
            ],
            action: { kind: 'stay_silent' },
          }),
        ],
        guidance: [],
      },
      't1'
    );
    expect(statText(ruleRow(0))).toContain(
      'When Channel is Email and Country is not Canada, stay out of the chat'
    );
  });

  it('moves a rule up', async () => {
    const first = rule({ id: 'r1', name: 'First' });
    const second = rule({ id: 'r2', name: 'Second' });
    wrapper = await mountPage({ rules: [first, second], guidance: [] }, 't1');
    await ruleRow(1)
      .find('button[aria-label="More for Second"]')
      .trigger('click');
    await buttonByText('Move up').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      { rules: [second, first], guidance: [] },
      't1'
    );
  });

  it('switches a rule off and saves', async () => {
    wrapper = await mountPage({ rules: [rule()], guidance: [] }, 't1');
    await ruleRow(0).find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      { rules: [rule({ enabled: false })], guidance: [] },
      't1'
    );
  });

  it('deletes a rule after confirming', async () => {
    wrapper = await mountPage({ rules: [rule()], guidance: [] }, 't1');
    await ruleRow(0).find('button[aria-label^="More for"]').trigger('click');
    await ruleRow(0)
      .findAll('button')
      .find(b => b.text() === 'Delete')
      .trigger('click');
    await wrapper
      .findAll('button')
      .filter(b => b.text() === 'Delete')
      .pop()
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      { rules: [], guidance: [] },
      't1'
    );
  });

  it('disables New rule at 20 rules', async () => {
    const rules = Array.from({ length: 20 }, (_, i) =>
      rule({ id: `r${i}`, name: `Rule ${i}` })
    );
    wrapper = await mountPage({ rules, guidance: [] }, 't1');
    expect(buttonByText('New rule').attributes('disabled')).toBe('');
  });

  it('adds escalation guidance', async () => {
    wrapper = await mountPage();
    await buttonByText('New guideline').trigger('click');
    await wrapper.find('textarea').setValue('Hand off legal threats.');
    await buttonByText('Add guideline').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      {
        rules: [],
        guidance: [
          {
            id: expect.any(String),
            text: 'Hand off legal threats.',
            enabled: true,
          },
        ],
      },
      null
    );
  });

  it('edits a guideline inline', async () => {
    const item = { id: 'g1', text: 'Old text.', enabled: true };
    wrapper = await mountPage({ rules: [], guidance: [item] }, 't1');
    await wrapper.find('button[aria-label^="More for"]').trigger('click');
    await buttonByText('Edit').trigger('click');
    await wrapper.find('textarea').setValue('New text.');
    await buttonByText('Save').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'escalation',
      { rules: [], guidance: [{ ...item, text: 'New text.' }] },
      't1'
    );
  });

  it('caps a guideline at 500 characters', async () => {
    wrapper = await mountPage();
    await buttonByText('New guideline').trigger('click');
    const box = wrapper.find('textarea');
    expect(box.attributes('maxlength')).toBe('500');
    await box.setValue('x'.repeat(501));
    expect(buttonByText('Add guideline').attributes('disabled')).toBe('');
  });
});
