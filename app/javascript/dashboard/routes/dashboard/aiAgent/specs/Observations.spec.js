import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Observations from '../pages/Observations.vue';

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

const obs = (id, title, condition = 'Customer is upset') => ({
  id,
  title,
  condition,
  enabled: true,
});
const policy = (id, title, observationIds = []) => ({
  id,
  category: 'other',
  title,
  text: 'Do it',
  enabled: true,
  observation_ids: observationIds,
});

// Search shows only on longer lists, so these pad a list past that point.
const fillers = ['3', '4', '5', '6', '7', '8'].map(id =>
  obs(id, `Filler ${id}`, 'Other')
);

const mountPage = async ({ observations = [], policies = [] } = {}) => {
  const values = {
    observations: { items: observations },
    guidance: { items: policies },
  };
  aiAgentAPI.trainSection.mockImplementation(async section =>
    reply(values[section])
  );
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, value) =>
    reply(value)
  );
  const wrapper = mount(Observations, {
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

describe('Observations page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('shows the empty state with no intro', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('Situations Magpie watches for.');
    expect(wrapper.text()).toContain('No observations yet');
  });

  it('adds an observation and saves the whole list', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New observation').trigger('click');
    await wrapper.find('input[aria-label="Title"]').setValue('Upset');
    await wrapper
      .find('textarea[id^="observation-condition"]')
      .setValue('The customer is upset.');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'observations',
      {
        items: [
          {
            id: expect.any(String),
            title: 'Upset',
            condition: 'The customer is upset.',
            enabled: true,
          },
        ],
      },
      't1'
    );
    expect(wrapper.text()).toContain('Upset');
  });

  it('opens the editor in place of the row it edits', async () => {
    const wrapper = await mountPage({
      observations: [obs('a', 'Refund ask'), obs('b', 'Shipping')],
    });
    await wrapper.findAll('button[aria-label^="More for"]')[0].trigger('click');
    await buttonByText(wrapper, 'Edit').trigger('click');
    const rows = wrapper.findAll('li');
    const editor = rows[0].find('section[aria-label="Edit observation"]');
    expect(editor.exists()).toBe(true);
    expect(wrapper.find('aside').exists()).toBe(false);
    expect(editor.find('input[aria-label="Title"]').element.value).toBe(
      'Refund ask'
    );
    expect(rows[1].text()).toContain('Shipping');
  });

  it('puts each field hint in a tooltip', async () => {
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'New observation').trigger('click');
    const editor = wrapper.find('section[aria-label="New observation"]');
    expect(editor.findAll('[role="img"][aria-label]').length).toBe(3);
  });

  it('filters by title and condition', async () => {
    const wrapper = await mountPage({
      observations: [
        obs('a', 'Refund ask', 'Wants money back'),
        obs('b', 'Shipping', 'Asks where the parcel is'),
        ...fillers,
      ],
    });
    const search = wrapper.find('input[type="search"]');
    await search.setValue('refund');
    expect(wrapper.text()).toContain('Refund ask');
    expect(wrapper.text()).not.toContain('Shipping');
    await search.setValue('parcel');
    expect(wrapper.text()).toContain('Shipping');
    expect(wrapper.text()).not.toContain('Refund ask');
    await search.setValue('zzz');
    expect(wrapper.text()).toContain('No observations match.');
  });

  it('shows how many policies use an observation', async () => {
    const wrapper = await mountPage({
      observations: [obs('a', 'Refund ask'), obs('b', 'Shipping')],
      policies: [
        policy('p1', 'Be kind', ['a']),
        policy('p2', 'Offer refund', ['a']),
      ],
    });
    expect(wrapper.text()).toContain('Used by 2 policies');
    expect(wrapper.text()).not.toContain('Used by 0');
  });

  it('names the policies in the delete dialog', async () => {
    const wrapper = await mountPage({
      observations: [obs('a', 'Refund ask')],
      policies: [
        policy('p1', 'Be kind', ['a']),
        policy('p2', 'Offer refund', ['a']),
        policy('p3', 'Unrelated'),
      ],
    });
    await wrapper.find('button[aria-label^="More for"]').trigger('click');
    await buttonByText(wrapper, 'Delete').trigger('click');
    await flushPromises();
    const dialog = wrapper.find('dialog');
    expect(dialog.text()).toContain('Be kind');
    expect(dialog.text()).toContain('Offer refund');
    expect(dialog.text()).not.toContain('Unrelated');
    expect(dialog.text()).toContain('stops applying until you give it one');
  });

  it('deletes after confirming', async () => {
    const wrapper = await mountPage({
      observations: [obs('a', 'Refund ask'), obs('b', 'Shipping')],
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
      'observations',
      { items: [obs('b', 'Shipping')] },
      't1'
    );
  });

  it('switching one off saves enabled false', async () => {
    const wrapper = await mountPage({ observations: [obs('a', 'Refund ask')] });
    await wrapper.find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'observations',
      { items: [{ ...obs('a', 'Refund ask'), enabled: false }] },
      't1'
    );
  });

  it('disables the add button at 40 items', async () => {
    const observations = Array.from({ length: 40 }, (_, i) =>
      obs(`o${i}`, `Obs ${i}`)
    );
    const wrapper = await mountPage({ observations });
    expect(
      buttonByText(wrapper, 'New observation').attributes('disabled')
    ).toBeDefined();
  });
});
