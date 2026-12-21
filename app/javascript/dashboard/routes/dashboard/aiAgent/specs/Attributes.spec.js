import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Attributes from '../pages/Attributes.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { trainSection: vi.fn(), updateTrainSection: vi.fn() },
}));

const reply = (value, updatedAt) => ({
  data: {
    draft: { value, updated_at: updatedAt },
    live: { value, updated_at: null },
    unpublished: false,
  },
});

const mountPage = async (value = { items: [] }, updatedAt = null) => {
  aiAgentAPI.trainSection.mockResolvedValue(reply(value, updatedAt));
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, saved) =>
    reply(saved, 't1')
  );
  const wrapper = mount(Attributes, {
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

const attribute = (over = {}) => ({
  key: 'topic',
  name: 'Topic',
  description: 'What it is about.',
  purpose: 'routing',
  values: [
    { name: 'A', description: '' },
    { name: 'B', description: '' },
  ],
  enabled: true,
  ...over,
});

describe('Attributes page', () => {
  let wrapper;
  const templateCard = key => wrapper.find(`[data-test="template-${key}"]`);
  const editor = () => wrapper.find('form');
  const buttonByText = text =>
    wrapper.findAll('button').find(b => b.text() === text);

  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });
  afterEach(() => wrapper?.unmount());

  it('hides the count far from the limit and shows six templates without an empty line', async () => {
    wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('No attributes yet');
    expect(wrapper.text()).not.toContain('Your attributes');
    expect(wrapper.text()).not.toContain('of 10');
    expect(wrapper.findAll('[data-test^="template-"]')).toHaveLength(6);
  });

  it('adds a template through the editor and saves it', async () => {
    wrapper = await mountPage();
    await templateCard('urgency').find('button').trigger('click');
    await editor().find('[data-test="save"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'attributes',
      {
        items: [
          expect.objectContaining({
            key: 'urgency',
            name: 'Urgency',
            purpose: 'escalation',
            enabled: true,
            values: expect.arrayContaining([
              { name: 'Urgent', description: expect.any(String) },
            ]),
          }),
        ],
      },
      null
    );
    expect(templateCard('urgency').text()).toContain('Added');
    expect(templateCard('urgency').find('button').attributes('disabled')).toBe(
      ''
    );
  });

  it('makes the key from the name', async () => {
    wrapper = await mountPage();
    await buttonByText('Create attribute').trigger('click');
    await wrapper.find('input[aria-label="Name"]').setValue('Order Status!');
    expect(wrapper.find('input[aria-label="Key"]').element.value).toBe(
      'order_status'
    );
  });

  it('refuses duplicate value names', async () => {
    wrapper = await mountPage();
    await templateCard('spam').find('button').trigger('click');
    const names = wrapper.findAll('input[aria-label="Value name"]');
    await names[1].setValue('spam');
    expect(editor().find('[data-test="save"]').attributes('disabled')).toBe('');
    expect(wrapper.text()).toContain('Give each value a different name.');
  });

  it('asks for at least 2 values', async () => {
    wrapper = await mountPage();
    await templateCard('spam').find('button').trigger('click');
    await wrapper
      .find('button[aria-label="Remove value Not spam"]')
      .trigger('click');
    expect(editor().find('[data-test="save"]').attributes('disabled')).toBe('');
    expect(wrapper.text()).toContain('Add at least 2 values.');
  });

  it('disables Create attribute at 10', async () => {
    const items = Array.from({ length: 10 }, (_, i) =>
      attribute({ key: `topic_${i}`, name: `Topic ${i}` })
    );
    wrapper = await mountPage({ items }, 't1');
    expect(wrapper.text()).toContain('10 of 10');
    expect(buttonByText('Create attribute').attributes('disabled')).toBe('');
  });

  it('keeps the key fixed when editing', async () => {
    wrapper = await mountPage({ items: [attribute()] }, 't1');
    await wrapper.find('button[aria-label^="More for"]').trigger('click');
    await buttonByText('Edit').trigger('click');
    const key = wrapper.find('input[aria-label="Key"]');
    expect(key.attributes('readonly')).toBeDefined();
    await wrapper.find('input[aria-label="Name"]').setValue('Other name');
    expect(key.element.value).toBe('topic');
  });

  it('switches an attribute off and saves', async () => {
    wrapper = await mountPage({ items: [attribute()] }, 't1');
    await wrapper.find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'attributes',
      { items: [attribute({ enabled: false })] },
      't1'
    );
  });

  it('deletes an attribute after confirming', async () => {
    wrapper = await mountPage({ items: [attribute()] }, 't1');
    await wrapper.find('button[aria-label^="More for"]').trigger('click');
    await buttonByText('Delete').trigger('click');
    const confirm = wrapper
      .findAll('button')
      .filter(b => b.text() === 'Delete')
      .pop();
    await confirm.trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'attributes',
      { items: [] },
      't1'
    );
  });

  it('shows a save error inside the editor and keeps it open', async () => {
    wrapper = await mountPage();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { data: { error: 'Someone else changed this.' } },
    });
    await templateCard('urgency').find('button').trigger('click');
    await editor().find('[data-test="save"]').trigger('click');
    await flushPromises();
    expect(editor().text()).toContain('Someone else changed this.');
  });

  it('makes a key that fits the pattern from awkward names', async () => {
    wrapper = await mountPage();
    await buttonByText('Create attribute').trigger('click');
    const name = wrapper.find('input[aria-label="Name"]');
    const key = () => wrapper.find('input[aria-label="Key"]').element.value;
    await name.setValue('  Topic ');
    expect(key()).toBe('topic');
    await name.setValue('2nd Line');
    expect(key()).toBe('nd_line');
    await name.setValue('Big   --  Deal');
    expect(key()).toBe('big_deal');
    await name.setValue('Topic !');
    expect(key()).toBe('topic');
  });

  it('limits the description to 300 characters', async () => {
    wrapper = await mountPage();
    await templateCard('urgency').find('button').trigger('click');
    const area = wrapper.find('textarea');
    expect(area.attributes('maxlength')).toBe('300');
    await area.setValue('x'.repeat(301));
    expect(editor().find('[data-test="save"]').attributes('disabled')).toBe('');
    expect(wrapper.text()).toContain(
      'The description can be 300 characters at most.'
    );
  });

  it('limits value descriptions to 200 characters', async () => {
    wrapper = await mountPage();
    await templateCard('spam').find('button').trigger('click');
    const input = wrapper.find('input[aria-label="Value description"]');
    expect(input.attributes('maxlength')).toBe('200');
    await input.setValue('x'.repeat(201));
    expect(editor().find('[data-test="save"]').attributes('disabled')).toBe('');
  });
});
