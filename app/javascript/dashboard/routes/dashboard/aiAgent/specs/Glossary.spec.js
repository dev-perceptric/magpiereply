import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Glossary from '../pages/Glossary.vue';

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

const term = (id, name, meaning = 'A plan', synonyms = []) => ({
  id,
  term: name,
  meaning,
  synonyms,
  enabled: true,
});

// Search shows only on longer lists, so these pad a list past that point.
const fillers = ['3', '4', '5', '6', '7', '8'].map(id =>
  term(`t${id}`, `Filler ${id}`, 'Other')
);

const mountPage = async (items = []) => {
  aiAgentAPI.trainSection.mockResolvedValue(reply({ items }));
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, value) =>
    reply(value)
  );
  const wrapper = mount(Glossary, {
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

const addSynonym = async (wrapper, value) => {
  const input = wrapper.find('input[id^="glossary-synonym"]');
  await input.setValue(value);
  await input.trigger('keydown.enter');
};

describe('Glossary page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('shows the empty state with no intro', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('Words your customers use');
    expect(wrapper.text()).toContain('No terms yet');
  });

  it('adds a term with two synonyms', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await wrapper.find('input[id^="glossary-term"]').setValue('Pro plan');
    await wrapper
      .find('textarea[id^="glossary-meaning"]')
      .setValue('Our paid plan with priority support.');
    await addSynonym(wrapper, 'pro');
    await addSynonym(wrapper, 'pro tier');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'glossary',
      {
        items: [
          {
            id: expect.any(String),
            term: 'Pro plan',
            meaning: 'Our paid plan with priority support.',
            synonyms: ['pro', 'pro tier'],
            enabled: true,
          },
        ],
      },
      't1'
    );
  });

  it('does not submit the form when Enter adds a synonym', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await addSynonym(wrapper, 'pro');
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    expect(wrapper.find('input[id^="glossary-synonym"]').element.value).toBe(
      ''
    );
  });

  it('saves a synonym still in the box', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await wrapper.find('input[id^="glossary-term"]').setValue('Pro plan');
    await wrapper
      .find('textarea[id^="glossary-meaning"]')
      .setValue('Our paid plan.');
    await addSynonym(wrapper, 'pro');
    await wrapper.find('input[id^="glossary-synonym"]').setValue('pro tier');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    const value = aiAgentAPI.updateTrainSection.mock.calls[0][1];
    expect(value.items[0].synonyms).toEqual(['pro', 'pro tier']);
  });

  it('lets Enter press a chip remove button', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await addSynonym(wrapper, 'pro');
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    });
    wrapper.find('[aria-label="Remove pro"]').element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('removes a synonym chip', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await addSynonym(wrapper, 'pro');
    await wrapper.find('[aria-label="Remove pro"]').trigger('click');
    expect(wrapper.find('[aria-label="Remove pro"]').exists()).toBe(false);
  });

  it('ignores blank and repeated synonyms', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    await addSynonym(wrapper, '   ');
    await addSynonym(wrapper, 'pro');
    await addSynonym(wrapper, 'Pro');
    expect(wrapper.findAll('[aria-label^="Remove "]')).toHaveLength(1);
  });

  it('refuses the 11th synonym', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New term').trigger('click');
    for (let i = 0; i < 11; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await addSynonym(wrapper, `word ${i}`);
    }
    expect(wrapper.findAll('[aria-label^="Remove "]')).toHaveLength(10);
    expect(wrapper.text()).toContain('A term can have 10 other words at most.');
  });

  it('finds a term by a synonym', async () => {
    const wrapper = await mountPage([
      term('t1', 'Pro plan', 'Paid', ['pro', 'pro tier']),
      term('t2', 'Refund', 'Money back'),
      ...fillers,
    ]);
    await wrapper.find('input[type="search"]').setValue('tier');
    expect(wrapper.text()).toContain('Pro plan');
    expect(wrapper.text()).not.toContain('Refund');
  });

  it('finds a term by its meaning', async () => {
    const wrapper = await mountPage([
      term('t1', 'Pro plan', 'Paid'),
      term('t2', 'Refund', 'Money back'),
      ...fillers,
    ]);
    await wrapper.find('input[type="search"]').setValue('money');
    expect(wrapper.text()).not.toContain('Pro plan');
    expect(wrapper.text()).toContain('Refund');
  });

  it('switching one off saves enabled false', async () => {
    const wrapper = await mountPage([term('t1', 'Pro plan')]);
    await wrapper.find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'glossary',
      { items: [{ ...term('t1', 'Pro plan'), enabled: false }] },
      't1'
    );
  });

  it('deletes after confirming', async () => {
    const wrapper = await mountPage([term('t1', 'Pro'), term('t2', 'Refund')]);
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
      'glossary',
      { items: [term('t2', 'Refund')] },
      't1'
    );
  });

  it('disables the add button at 100 items', async () => {
    const items = Array.from({ length: 100 }, (_, i) =>
      term(`t${i}`, `Term ${i}`)
    );
    const wrapper = await mountPage(items);
    expect(
      buttonByText(wrapper, 'New term').attributes('disabled')
    ).toBeDefined();
  });
});
