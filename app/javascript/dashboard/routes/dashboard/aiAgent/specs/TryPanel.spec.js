import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import TryPanel from '../components/TryPanel.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { preview: vi.fn() } }));

const answer = (reply, steps = [], extra = {}) => ({
  data: {
    reply,
    steps: steps.map(label => ({ label })),
    sources: [],
    handoff: false,
    attributes: {},
    rule: null,
    procedure: null,
    ...extra,
  },
});

const ADA = { id: 5, name: 'Ada', email: 'ada@example.com' };
// Stands in for the contact search: one button that picks Ada.
const ContactPicker = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template:
    "<button type=\"button\" data-pick @click=\"$emit('update:modelValue', modelValue ? null : { id: 5, name: 'Ada', email: 'ada@example.com' })\">pick</button>",
};
const mountPanel = () =>
  mount(TryPanel, { global: { stubs: { ContactPicker } } });

const send = async (wrapper, text) => {
  await wrapper.find('input[name="message"]').setValue(text);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('TryPanel', () => {
  it('sends the whole chat', async () => {
    aiAgentAPI.preview
      .mockResolvedValueOnce(answer('Which order?'))
      .mockResolvedValueOnce(answer('Refunded.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'I was charged twice');
    await send(wrapper, 'Order 1042');
    expect(aiAgentAPI.preview.mock.calls[1][0].messages).toEqual([
      { role: 'customer', content: 'I was charged twice' },
      { role: 'magpie', content: 'Which order?' },
      { role: 'customer', content: 'Order 1042' },
    ]);
    expect(wrapper.text()).toContain('Refunded.');
  });

  it('uses unpublished changes by default', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].useDraft).toBe(true);
    await wrapper.find('input[name="use-draft"]').setValue(false);
    await send(wrapper, 'Hello again');
    expect(aiAgentAPI.preview.mock.calls[1][0].useDraft).toBe(false);
  });

  it('chats as a signed-in customer with their email', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await wrapper.find('input[name="email"]').setValue('maya@example.com');
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].customer).toEqual({
      email: 'maya@example.com',
      verified: true,
    });
    await wrapper.find('input[value="visitor"]').setValue(true);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[1][0].customer).toEqual({
      verified: false,
    });
  });

  it('lists what Magpie did', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('I found the duplicate.', [
        'Looked up recent charges',
        'Would refund $34.00 (preview)',
      ])
    );
    const wrapper = mount(TryPanel);
    await send(wrapper, 'I was charged twice');
    const steps = wrapper.findAll('[data-step]').map(step => step.text());
    expect(steps).toEqual([
      'Looked up recent charges',
      'Would refund $34.00 (preview)',
    ]);
    expect(wrapper.html().indexOf('Would refund')).toBeLessThan(
      wrapper.html().indexOf('I found the duplicate.')
    );
  });

  it('shows the hourly limit message', async () => {
    aiAgentAPI.preview.mockRejectedValue({
      response: {
        status: 429,
        data: {
          error: 'You can try 60 messages an hour. Try again in a few minutes.',
        },
      },
    });
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'You can try 60 messages an hour. Try again in a few minutes.'
    );
  });

  it('starts over', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    await wrapper
      .findAll('button')
      .find(button => button.text() === 'Start over')
      .trigger('click');
    expect(wrapper.text()).not.toContain('Hi.');
  });

  it('leaves out its own title inside a panel that already has one', () => {
    const wrapper = mount(TryPanel, { props: { showTitle: false } });
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.text()).toContain('Start over');
    expect(wrapper.find('section').attributes('aria-label')).toBe('Try Magpie');
  });

  it('keeps a long chat going by sending only the latest 20 messages', async () => {
    const EXCHANGES = 12;
    const MAX_MESSAGES = 20;
    aiAgentAPI.preview.mockResolvedValue(answer('Sure.'));
    const wrapper = mount(TryPanel);
    for (let turn = 1; turn <= EXCHANGES; turn += 1) {
      // eslint-disable-next-line no-await-in-loop
      await send(wrapper, `Question ${turn}`);
    }
    const sent = aiAgentAPI.preview.mock.calls.at(-1)[0].messages;
    expect(sent.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(sent[0].role).toBe('customer');
    expect(sent.at(-1)).toEqual({
      role: 'customer',
      content: `Question ${EXCHANGES}`,
    });
  });

  it('leaves out an empty reply so later messages still send', async () => {
    aiAgentAPI.preview
      .mockResolvedValueOnce(answer(''))
      .mockResolvedValueOnce(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    await send(wrapper, 'Anyone there?');
    expect(aiAgentAPI.preview.mock.calls[1][0].messages).toEqual([
      { role: 'customer', content: 'Hello' },
      { role: 'customer', content: 'Anyone there?' },
    ]);
  });

  it('sends the picked contact with each message', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mountPanel();
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls.at(-1)[0].contactId).toBeNull();
    await wrapper.find('[data-pick]').trigger('click');
    await send(wrapper, 'Hello again');
    expect(aiAgentAPI.preview.mock.calls.at(-1)[0].contactId).toBe(ADA.id);
  });

  it('shows tags and the rule under an answer', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('', ['Would hand this to Billing (rule: urgent)'], {
        handoff: true,
        attributes: { Urgency: 'High' },
        rule: { name: 'urgent', because: 'Urgency is Urgent' },
      })
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help now');
    expect(wrapper.find('[data-attribute]').text()).toBe('Urgency: High');
    expect(wrapper.find('[data-rule]').text()).toBe(
      'Rule: urgent (Urgency is Urgent)'
    );
  });

  it('clears the chat when the contact changes', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi there.'));
    const wrapper = mountPanel();
    await send(wrapper, 'Hello');
    expect(wrapper.text()).toContain('Hi there.');
    await wrapper.find('[data-pick]').trigger('click');
    expect(wrapper.text()).not.toContain('Hi there.');
    expect(wrapper.text()).not.toContain('Hello');
  });
});
