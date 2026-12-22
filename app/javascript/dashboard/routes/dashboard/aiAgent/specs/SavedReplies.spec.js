import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import SavedReplies from '../pages/SavedReplies.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
  },
}));

const reply = value => ({
  data: {
    draft: { value, updated_at: 't1' },
    live: { value, updated_at: 't0' },
    unpublished: false,
  },
});

const obs = (id, title, enabled = true) => ({
  id,
  title,
  condition: 'Customer is upset',
  enabled,
});
const saved = (id, text, observationIds = []) => ({
  id,
  text,
  observation_ids: observationIds,
  enabled: true,
});

const mountPage = async ({ replies = [], observations = [] } = {}) => {
  const values = {
    saved_replies: { items: replies },
    observations: { items: observations },
  };
  aiAgentAPI.trainSection.mockImplementation(async section =>
    reply(values[section])
  );
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, value) =>
    reply(value)
  );
  const wrapper = mount(SavedReplies, {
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

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(b => b.text() === text);

describe('Saved replies page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('shows the empty state with no intro', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('Example replies Magpie copies');
    expect(wrapper.text()).toContain('No saved replies yet');
  });

  it('adds a reply tied to one observation', async () => {
    const wrapper = await mountPage({
      observations: [obs('o1', 'Upset'), obs('o2', 'Refund')],
    });
    await buttonByText(wrapper, 'New saved reply').trigger('click');
    await wrapper
      .find('textarea[id^="saved-reply-text"]')
      .setValue('Sorry about that.');
    await wrapper.find('input[value="o1"]').setValue(true);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'saved_replies',
      {
        items: [
          {
            id: expect.any(String),
            text: 'Sorry about that.',
            observation_ids: ['o1'],
            enabled: true,
          },
        ],
      },
      't1'
    );
  });

  it('lists switched-off observations and marks them off', async () => {
    const wrapper = await mountPage({
      observations: [obs('o1', 'Upset'), obs('o2', 'Off one', false)],
    });
    await buttonByText(wrapper, 'New saved reply').trigger('click');
    expect(wrapper.find('input[value="o1"]').exists()).toBe(true);
    const off = wrapper.find('input[value="o2"]');
    expect(off.exists()).toBe(true);
    expect(off.element.closest('label').textContent).toContain('(off)');
  });

  it('disables unchecked boxes at 5 observations', async () => {
    const observations = Array.from({ length: 6 }, (_, i) =>
      obs(`o${i}`, `Obs ${i}`)
    );
    const wrapper = await mountPage({ observations });
    await buttonByText(wrapper, 'New saved reply').trigger('click');
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await wrapper.find(`input[value="o${i}"]`).setValue(true);
    }
    expect(
      wrapper.find('input[value="o5"]').attributes('disabled')
    ).toBeDefined();
    expect(
      wrapper.find('input[value="o0"]').attributes('disabled')
    ).toBeUndefined();
  });

  it.each(['Hi {{ name }}', 'Hi {% if x %}', 'Use code {#SAVE10}'])(
    'blocks the save when the text has template marks: %s',
    async text => {
      const wrapper = await mountPage();
      await buttonByText(wrapper, 'New saved reply').trigger('click');
      await wrapper.find('textarea[id^="saved-reply-text"]').setValue(text);
      expect(wrapper.text()).toContain("Saved replies can't use {{, {% or {#.");
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    }
  );

  it('shows the reply text and observation names on the card', async () => {
    const wrapper = await mountPage({
      replies: [saved('r1', 'Sorry about that.', ['o1', 'gone'])],
      observations: [obs('o1', 'Upset')],
    });
    expect(wrapper.text()).toContain('Sorry about that.');
    expect(wrapper.text()).toContain('Upset');
  });

  it('labels the switch with a short preview', async () => {
    const long = 'A'.repeat(200);
    const wrapper = await mountPage({ replies: [saved('r1', long)] });
    const label = wrapper.find('[role="switch"]').attributes('aria-label');
    expect(label.length).toBeLessThan(80);
    expect(label).toContain('AAAA');
  });

  it('switching one off saves enabled false', async () => {
    const wrapper = await mountPage({ replies: [saved('r1', 'Hello')] });
    await wrapper.find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'saved_replies',
      { items: [{ ...saved('r1', 'Hello'), enabled: false }] },
      't1'
    );
  });

  it('deletes after confirming', async () => {
    const wrapper = await mountPage({
      replies: [saved('r1', 'Hello'), saved('r2', 'Bye')],
    });
    await wrapper.find('button[aria-label^="More for"]').trigger('click');
    await buttonByText(wrapper, 'Delete').trigger('click');
    await flushPromises();
    await wrapper
      .find('dialog')
      .findAll('button')
      .find(b => b.text() === 'Delete')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'saved_replies',
      { items: [saved('r2', 'Bye')] },
      't1'
    );
  });

  it('disables the add button at 50 items', async () => {
    const replies = Array.from({ length: 50 }, (_, i) =>
      saved(`r${i}`, `Reply ${i}`)
    );
    const wrapper = await mountPage({ replies });
    expect(
      buttonByText(wrapper, 'New saved reply').attributes('disabled')
    ).toBeDefined();
  });
});
