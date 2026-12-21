import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import PreviewPanel from '../components/PreviewPanel.vue';
import { menuSelect, pickOption } from './menuSelect';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { preview: vi.fn(), setup: vi.fn() },
}));
const push = vi.fn();
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  aiAgentAPI.preview.mockReset();
  aiAgentAPI.setup.mockResolvedValue({
    data: { steps: { content: true }, widget: false },
  });
  push.mockReset();
});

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
  mount(PreviewPanel, { global: { stubs: { ContactPicker } } });

const showTimeline = async wrapper => {
  await wrapper
    .findAll('button')
    .find(button => button.text() === 'What Magpie did')
    .trigger('click');
};

const send = async (wrapper, text) => {
  await wrapper.find('input[name="message"]').setValue(text);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('PreviewPanel', () => {
  it('sends the whole chat', async () => {
    aiAgentAPI.preview
      .mockResolvedValueOnce(answer('Which order?'))
      .mockResolvedValueOnce(answer('Refunded.'));
    const wrapper = mount(PreviewPanel);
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
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].useDraft).toBe(true);
    await wrapper.find('input[name="use-draft"]').setValue(false);
    await send(wrapper, 'Hello again');
    expect(aiAgentAPI.preview.mock.calls[1][0].useDraft).toBe(false);
  });

  it('chats as a signed-in customer with their email', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(PreviewPanel);
    await pickOption(menuSelect(wrapper, 'testing-as'), 'customer');
    await wrapper.find('input[name="email"]').setValue('maya@example.com');
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].customer).toEqual({
      email: 'maya@example.com',
      verified: true,
    });
    await pickOption(menuSelect(wrapper, 'testing-as'), 'visitor');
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
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'I was charged twice');
    await showTimeline(wrapper);
    const steps = wrapper.findAll('[data-step]').map(step => step.text());
    expect(steps).toEqual([
      'Looked up recent charges',
      'Would refund $34.00 (preview)',
    ]);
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
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'Hello');
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'You can try 60 messages an hour. Try again in a few minutes.'
    );
  });

  it('starts over', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'Hello');
    await wrapper.find('button[aria-label="Start over"]').trigger('click');
    expect(wrapper.text()).not.toContain('Hi.');
  });

  it('leaves out its own title inside a panel that already has one', () => {
    const wrapper = mount(PreviewPanel, { props: { showTitle: false } });
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.find('button[aria-label="Start over"]').exists()).toBe(true);
    expect(wrapper.find('section').attributes('aria-label')).toBe('Preview');
  });

  it('keeps a long chat going by sending only the latest 20 messages', async () => {
    const EXCHANGES = 12;
    const MAX_MESSAGES = 20;
    aiAgentAPI.preview.mockResolvedValue(answer('Sure.'));
    const wrapper = mount(PreviewPanel);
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
    const wrapper = mount(PreviewPanel);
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
    await pickOption(menuSelect(wrapper, 'testing-as'), 'contact');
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
    await showTimeline(wrapper);
    expect(wrapper.find('[data-attribute]').text()).toBe('Set Urgency to High');
    expect(wrapper.find('[data-rule]').text()).toBe("Rule 'urgent' matched");
  });

  it('says so in the chat when a rule hands off with no reply, and links to what Magpie did', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('', ['Would hand this to Billing (rule: urgent)'], {
        handoff: true,
        rule: { name: 'urgent', because: 'Urgency is Urgent' },
      })
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help now');
    const note = wrapper.find('[data-test="silent-turn"]');
    expect(note.text()).toContain('Magpie would hand this chat to a person');
    expect(note.find('.i-lucide-user').exists()).toBe(true);
    await note.find('button').trigger('click');
    expect(wrapper.text()).toContain("Rule 'urgent' matched");
  });

  it('gives the Testing as selects of docked and sheet panels different ids', () => {
    // The layout mounts both at once, inside one app.
    const wrapper = mount({
      components: { PreviewPanel },
      template: '<div><PreviewPanel /><PreviewPanel /></div>',
    });
    const [first, second] = wrapper
      .findAll('[data-select="testing-as"] button')
      .map(button => button.attributes('id'));
    expect(first).toBeTruthy();
    expect(first).not.toBe(second);
    expect(wrapper.find('label[for]').attributes('for')).toBe(first);
  });

  it('clears the chat when the contact changes', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi there.'));
    const wrapper = mountPanel();
    await pickOption(menuSelect(wrapper, 'testing-as'), 'contact');
    await send(wrapper, 'Hello');
    expect(wrapper.text()).toContain('Hi there.');
    await wrapper.find('[data-pick]').trigger('click');
    expect(wrapper.text()).not.toContain('Hi there.');
    expect(wrapper.text()).not.toContain('Hello');
  });

  it('sends channel email after switching to Email and starts over', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].channel).toBe('chat');
    await wrapper
      .findAll('button')
      .find(button => button.text() === 'Email')
      .trigger('click');
    expect(wrapper.text()).not.toContain('Hi.');
    await send(wrapper, 'Hello by email');
    expect(aiAgentAPI.preview.mock.calls[1][0].channel).toBe('email');
    expect(aiAgentAPI.preview.mock.calls[1][0].messages).toEqual([
      { role: 'customer', content: 'Hello by email' },
    ]);
  });

  it('a visitor sends verified false and no contact', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(PreviewPanel);
    await send(wrapper, 'Hello');
    const sent = aiAgentAPI.preview.mock.calls[0][0];
    expect(sent.customer).toEqual({ verified: false });
    expect(sent.contactId).toBeNull();
  });

  it('a signed-in customer sends the email as verified', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(PreviewPanel);
    await pickOption(menuSelect(wrapper, 'testing-as'), 'customer');
    await wrapper.find('input[name="email"]').setValue('maya@example.com');
    await send(wrapper, 'Hello');
    const sent = aiAgentAPI.preview.mock.calls[0][0];
    expect(sent.customer).toEqual({
      email: 'maya@example.com',
      verified: true,
    });
    expect(sent.contactId).toBeNull();
  });

  it('a real contact sends contact_id', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mountPanel();
    await pickOption(menuSelect(wrapper, 'testing-as'), 'contact');
    await wrapper.find('[data-pick]').trigger('click');
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].contactId).toBe(ADA.id);
  });

  it('What Magpie did lists attributes, rule, guidance and sources of the latest answer', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('Done.', ['Looked up recent charges'], {
        attributes: { Urgency: 'High' },
        rule: { name: 'urgent', because: 'Urgency is Urgent' },
        guidance: [{ title: 'Be brief' }],
        sources: [{ title: 'Refund policy' }, { title: 'Pricing' }],
        handoff: true,
      })
    );
    const wrapper = mountPanel();
    expect(wrapper.text()).toContain(
      'Test conversations stay private and never reach your customers.'
    );
    await send(wrapper, 'Help');
    await showTimeline(wrapper);
    const text = wrapper.text();
    expect(text).toContain('Set Urgency to High');
    expect(text).toContain("Rule 'urgent' matched");
    expect(text).toContain("Followed 'Be brief'");
    expect(text).toContain('Used 2 sources');
    expect(text).toContain('Refund policy');
    expect(text).toContain('Would hand this chat to a person');
  });

  it('What Magpie did shows labels, cost and matched rules with their methods', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('Done.', [], {
        labels: ['billing'],
        cost_usd: '0.00400',
        matched: [
          {
            id: '12',
            title: 'Refund rules',
            kind: 'policy',
            method: 'quick',
            selected: true,
            rationale: 'Asked for money back',
          },
          {
            id: null,
            title: 'Be kind',
            kind: 'core',
            method: 'model',
            selected: false,
            rationale: null,
          },
        ],
      })
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help');
    await showTimeline(wrapper);
    const text = wrapper.text();
    expect(text).toContain('Would add labels');
    expect(text).toContain('billing');
    expect(text).toContain('This try-out cost $0.004');
    expect(wrapper.find('[data-test="rules-used"]').text()).toContain(
      'Quick match'
    );
    expect(wrapper.find('[data-test="rules-used"]').text()).toContain(
      'Asked for money back'
    );
    expect(wrapper.find('[data-test="rules-unused"]').text()).toContain(
      'Model check'
    );
  });

  it('lists each fact once: no Tagged step beside the attribute rows', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('Done.', ['Tagged: Urgency High', 'Looked up recent charges'], {
        attributes: { Urgency: 'High' },
      })
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help');
    await showTimeline(wrapper);
    expect(wrapper.findAll('[data-attribute]')).toHaveLength(1);
    expect(wrapper.findAll('[data-step]').map(step => step.text())).toEqual([
      'Looked up recent charges',
    ]);
  });

  it('drops the rule step when a rule matched', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('', ['Would hand this to Billing (rule: urgent)'], {
        handoff: true,
        rule: { name: 'urgent', because: 'Urgency is Urgent' },
      })
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help now');
    await showTimeline(wrapper);
    expect(wrapper.findAll('[data-step]')).toHaveLength(0);
    expect(wrapper.findAll('[data-rule]')).toHaveLength(1);
    expect(wrapper.findAll('[data-handoff]')).toHaveLength(1);
  });

  it('keeps two steps with the same label', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('Done.', ['Looked up order', 'Looked up order'])
    );
    const wrapper = mountPanel();
    await send(wrapper, 'Help');
    await showTimeline(wrapper);
    expect(wrapper.findAll('[data-step]')).toHaveLength(2);
  });

  it('tells you what to do on What Magpie did before any answer', async () => {
    const wrapper = mountPanel();
    await showTimeline(wrapper);
    expect(wrapper.text()).toContain('Send a message to see what Magpie does.');
  });

  it('shows Add content when there is no content', async () => {
    aiAgentAPI.setup.mockResolvedValue({
      data: { steps: { content: false }, widget: false },
    });
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.text()).toContain('Start a preview chat');
    await wrapper
      .findAll('button')
      .find(button => button.text() === 'Add content')
      .trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'ai_agent_content' });
  });

  it('shows the plain empty message when there is content', async () => {
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.text()).toContain('Start a test conversation');
    expect(wrapper.text()).not.toContain('Add content');
  });
});
