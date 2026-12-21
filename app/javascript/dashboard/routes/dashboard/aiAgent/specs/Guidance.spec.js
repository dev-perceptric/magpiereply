import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Guidance from '../pages/Guidance.vue';
import { menuSelect, pickOption, selectValue } from './menuSelect';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    itemStats: vi.fn(),
  },
}));

const BASICS = { name: 'Magpie', tone: 'neutral', length: 'standard' };
const reply = value => ({
  data: {
    draft: { value, updated_at: 't1' },
    live: { value, updated_at: 't0' },
    unpublished: false,
  },
});

const OBSERVATIONS_DEFAULT = [
  { id: 'o1', title: 'Asks for refund', condition: 'x', enabled: true },
  { id: 'o2', title: 'Off one', condition: 'y', enabled: false },
];
const OBSERVATIONS = { items: OBSERVATIONS_DEFAULT };
const SAVED_REPLIES = {
  items: [{ id: 's1', text: 'Hello', observation_ids: [], enabled: true }],
};

const mountPage = async (guidance = { items: [] }, failing = []) => {
  const values = {
    basics: BASICS,
    guidance,
    observations: OBSERVATIONS,
    saved_replies: SAVED_REPLIES,
  };
  aiAgentAPI.trainSection.mockImplementation(async section => {
    if (failing.includes(section)) throw new Error('down');
    return reply(values[section]);
  });
  aiAgentAPI.updateTrainSection.mockImplementation(async (section, value) =>
    reply(value)
  );
  const wrapper = mount(Guidance, {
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

const item = (over = {}) => ({
  id: 'abc',
  category: 'spam',
  title: 'Crypto',
  text: 'Treat crypto offers as spam.',
  enabled: true,
  ...over,
});

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(b => b.text() === text);

const CATEGORY_NAMES = [
  'Communication style',
  'Context and clarification',
  'Content and sources',
  'Spam',
  'Other',
];
// The policy editor opens inline, in the list, as a labelled section.
const EDITOR = 'section[aria-label$="policy"]';
// Each category has its own New button under its table.
const newPolicy = async (wrapper, index) => {
  await wrapper
    .find(`button[aria-label="New policy in ${CATEGORY_NAMES[index]}"]`)
    .trigger('click');
};
const statCells = row =>
  ['used', 'solved', 'handed_off'].map(key =>
    row
      .find(`[data-test="stat-${key}"]`)
      .text()
      .replace(/^\D+\s/, '')
  );
// Edit and Delete sit in each row's menu.
const rowAction = async (wrapper, label, index = 0) => {
  await wrapper
    .findAll('button[aria-label^="More for"]')
    [index].trigger('click');
  await buttonByText(wrapper, label).trigger('click');
};

describe('Guidance page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('loads stats for its kind once and shows them on the matching row', async () => {
    aiAgentAPI.itemStats.mockResolvedValue({
      data: {
        items: { abc: { used: 8, solved: 50, handed_off: 25 } },
        days: 28,
      },
    });
    const wrapper = await mountPage({
      items: [item(), item({ id: 'xyz', title: 'Other' })],
    });
    expect(aiAgentAPI.itemStats).toHaveBeenCalledTimes(1);
    expect(aiAgentAPI.itemStats).toHaveBeenCalledWith('guidance');
    expect(statCells(wrapper.find('[data-test="policy-abc"]'))).toEqual([
      '8',
      '50%',
      '25%',
    ]);
    // A policy that hasn't been used yet shows 0 uses and dashes for rates.
    expect(statCells(wrapper.find('[data-test="policy-xyz"]'))).toEqual([
      '0',
      '--',
      '--',
    ]);
  });

  it('shows no numbers and no alert when stats fail', async () => {
    aiAgentAPI.itemStats.mockRejectedValue(new Error('down'));
    const wrapper = await mountPage({ items: [item()] });
    expect(statCells(wrapper.find('[data-test="policy-abc"]'))).toEqual([
      '--',
      '--',
      '--',
    ]);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('shows all five categories as empty tables, each with its own New', async () => {
    const wrapper = await mountPage();
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(CATEGORY_NAMES);
    expect(wrapper.findAll('table')).toHaveLength(5);
    expect(
      wrapper.findAll('td').filter(td => td.text().startsWith('No policies'))
    ).toHaveLength(5);
    CATEGORY_NAMES.forEach(name =>
      expect(
        wrapper.find(`button[aria-label="New policy in ${name}"]`).exists()
      ).toBe(true)
    );
    expect(wrapper.find('th').text()).toBe('Name');
    expect(wrapper.text()).not.toContain('Neutral tone, Standard length');
    expect(wrapper.text()).not.toContain('Tell Magpie how to write');
    expect(wrapper.text()).not.toContain('characters used');
  });

  it('counts policies on their category and opens New inside the table', async () => {
    const wrapper = await mountPage({ items: [item(), item({ id: 'b' })] });
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual([
      'Communication style',
      'Context and clarification',
      'Content and sources',
      'Spam 2',
      'Other',
    ]);
    await newPolicy(wrapper, 3);
    const spam = wrapper.findAll('section')[3];
    expect(spam.find('table section[aria-label="New policy"]').exists()).toBe(
      true
    );
    expect(
      wrapper.find('button[aria-label="New policy in Spam"]').exists()
    ).toBe(false);
  });

  it('fills a new policy from an example chip', async () => {
    const wrapper = await mountPage();
    await newPolicy(wrapper, 0);
    const chips = wrapper.find(
      '[role="group"][aria-label="Start from an example"]'
    );
    expect(chips.findAll('button').map(b => b.text())).toEqual([
      'Use plain words',
      'Keep answers short',
      "Don't promise outcomes",
      '2 more',
    ]);
    await buttonByText(wrapper, 'Keep answers short').trigger('click');
    expect(wrapper.find('input[aria-label="Title"]').element.value).toBe(
      'Keep answers short'
    );
    expect(wrapper.find('textarea#policy-do').element.value).toContain(
      'two or three sentences'
    );
    // Once there are words, the examples step aside so nothing gets overwritten.
    expect(wrapper.find('[aria-label="Start from an example"]').exists()).toBe(
      false
    );
  });

  it('shows the rest of the examples on more, and the right ones per category', async () => {
    const wrapper = await mountPage();
    await newPolicy(wrapper, 3);
    expect(wrapper.text()).toContain('Crypto and investment offers');
    expect(wrapper.text()).not.toContain('Use plain words');
    const other = await mountPage();
    await newPolicy(other, 0);
    await buttonByText(other, '2 more').trigger('click');
    expect(other.text()).toContain('Apologize once');
  });

  it('offers no examples when editing a policy', async () => {
    const wrapper = await mountPage({ items: [item()] });
    await rowAction(wrapper, 'Edit');
    expect(wrapper.find('[aria-label="Start from an example"]').exists()).toBe(
      false
    );
  });

  it('opens the editor when a row is clicked', async () => {
    const wrapper = await mountPage({ items: [item()] });
    await wrapper
      .findAll('button')
      .find(b => b.text().startsWith('Crypto'))
      .trigger('click');
    expect(wrapper.find('input[aria-label="Title"]').element.value).toBe(
      'Crypto'
    );
  });

  it('adds a guideline to its category and saves the whole list', async () => {
    const wrapper = await mountPage();
    await newPolicy(wrapper, 3);
    await wrapper.find('input[aria-label="Title"]').setValue('Crypto');
    await wrapper
      .find('textarea#policy-do')
      .setValue('Treat crypto offers as spam.');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'guidance',
      {
        items: [
          expect.objectContaining({
            category: 'spam',
            title: 'Crypto',
            text: 'Treat crypto offers as spam.',
            enabled: true,
          }),
        ],
      },
      't1'
    );
    expect(wrapper.text()).toContain('Crypto');
  });

  it('switching a guideline off saves enabled false', async () => {
    const wrapper = await mountPage({ items: [item()] });
    await wrapper.find('[role="switch"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'guidance',
      { items: [item({ enabled: false })] },
      't1'
    );
  });

  it('no longer shows the name, tone and length', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('input[aria-label="Name"]').exists()).toBe(false);
    expect(buttonByText(wrapper, 'Short')).toBeUndefined();
    expect(aiAgentAPI.trainSection).not.toHaveBeenCalledWith('basics');
  });

  it('keeps the editor open and shows the error when the save fails', async () => {
    const wrapper = await mountPage();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: {
        status: 422,
        data: { error: 'Guidance can hold 8,000 characters in all.' },
      },
    });
    await newPolicy(wrapper, 0);
    await wrapper.find('input[aria-label="Title"]').setValue('A');
    await wrapper.find('textarea#policy-do').setValue('B');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('form').exists()).toBe(true);
    expect(wrapper.find(EDITOR).text()).toContain(
      'Guidance can hold 8,000 characters in all.'
    );
  });

  it('does not list a rejected guideline after the editor is cancelled', async () => {
    const wrapper = await mountPage();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 422, data: { error: 'Too long.' } },
    });
    await newPolicy(wrapper, 0);
    await wrapper.find('input[aria-label="Title"]').setValue('Ghost');
    await wrapper.find('textarea#policy-do').setValue('Boo');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('textarea#policy-do').element.value).toBe('Boo');
    await buttonByText(wrapper, 'Cancel').trigger('click');
    expect(wrapper.text()).not.toContain('Ghost');
    expect(wrapper.text()).toContain('No policies yet. Click New to add one.');
  });

  it('shows a failed delete inside the confirm dialog and keeps the row', async () => {
    const wrapper = await mountPage({ items: [item()] });
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { status: 409, data: { error: 'Reload please.' } },
    });
    await rowAction(wrapper, 'Delete');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('form').text()).toContain('Reload please.');
    expect(wrapper.text()).toContain('Crypto');
    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
  });

  it('deletes a guideline after confirming', async () => {
    const wrapper = await mountPage({ items: [item()] });
    await rowAction(wrapper, 'Delete');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'guidance',
      { items: [] },
      't1'
    );
  });

  it('asks to delete a policy', async () => {
    const wrapper = await mountPage({ items: [item()] });
    expect(wrapper.find('dialog').text()).toContain('Delete this policy?');
  });

  it('removes links to a deleted policy from the others', async () => {
    const wrapper = await mountPage({
      items: [
        item({ links: [{ kind: 'needs', target: 'other' }] }),
        item({ id: 'other', title: 'Other' }),
      ],
    });
    await rowAction(wrapper, 'Delete', 1);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'guidance',
      { items: [item({ links: [], enabled: false })] },
      't1'
    );
  });

  describe('dependents of a deleted policy', () => {
    const dependentItems = () => [
      item({ id: 'base', title: 'Base' }),
      item({
        id: 'dep',
        title: 'Dependent',
        links: [{ kind: 'needs', target: 'base' }],
      }),
    ];
    const askDeleteBase = async wrapper => {
      await rowAction(wrapper, 'Delete', 0);
    };

    it('warns and turns dependents off by default', async () => {
      const wrapper = await mountPage({ items: dependentItems() });
      await askDeleteBase(wrapper);
      const dialog = wrapper.find('dialog');
      expect(dialog.text()).toContain(
        'These policies will apply in every chat once this one is gone.'
      );
      expect(dialog.text()).toContain('Dependent');
      expect(dialog.find('input[type="checkbox"]').element.checked).toBe(true);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
        'guidance',
        {
          items: [
            item({
              id: 'dep',
              title: 'Dependent',
              links: [],
              enabled: false,
            }),
          ],
        },
        't1'
      );
    });

    it('leaves dependents on when the box is unchecked', async () => {
      const wrapper = await mountPage({ items: dependentItems() });
      await askDeleteBase(wrapper);
      await wrapper.find('dialog input[type="checkbox"]').setValue(false);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const [, value] = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      );
      expect(value.items).toEqual([
        item({ id: 'dep', title: 'Dependent', links: [] }),
      ]);
    });

    const expectKept = async (dependent, expected) => {
      const wrapper = await mountPage({
        items: [
          item({ id: 'base', title: 'Base' }),
          item({ id: 'b2', title: 'Second' }),
          dependent,
        ],
      });
      await askDeleteBase(wrapper);
      expect(wrapper.find('dialog').text()).not.toContain('every chat');
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const [, value] = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      );
      expect(value.items.find(i => i.id === 'dep')).toEqual(expected);
    };

    it('keeps a policy that still needs another policy', async () => {
      const dep = item({
        id: 'dep',
        title: 'Dependent',
        links: [
          { kind: 'needs', target: 'base' },
          { kind: 'needs', target: 'b2' },
        ],
      });
      await expectKept(dep, {
        ...dep,
        links: [{ kind: 'needs', target: 'b2' }],
      });
    });

    it('keeps a policy with its own observations', async () => {
      const dep = item({
        id: 'dep',
        title: 'Dependent',
        observation_ids: ['o1'],
        links: [{ kind: 'needs', target: 'base' }],
      });
      await expectKept(dep, { ...dep, links: [] });
    });

    it('skips a dependent that is already off', async () => {
      const dep = item({
        id: 'dep',
        title: 'Dependent',
        enabled: false,
        links: [{ kind: 'needs', target: 'base' }],
      });
      await expectKept(dep, { ...dep, links: [] });
    });

    it('does not warn when the dependent has its own When', async () => {
      const wrapper = await mountPage({
        items: [
          item({ id: 'base', title: 'Base' }),
          item({
            id: 'dep',
            title: 'Dependent',
            when: 'Asks for a refund',
            links: [{ kind: 'needs', target: 'base' }],
          }),
        ],
      });
      await askDeleteBase(wrapper);
      expect(wrapper.find('dialog').text()).not.toContain('every chat');
    });
  });

  describe('effort and check switches', () => {
    it('shows both switches off for an older item', async () => {
      const wrapper = await mountPage({ items: [item()] });
      await rowAction(wrapper, 'Edit');
      const effort = wrapper.find(
        'button[aria-label="Raise effort when this applies"]'
      );
      const check = wrapper.find(
        'button[aria-label="Check twice before acting"]'
      );
      expect(effort.exists()).toBe(true);
      expect(effort.attributes('aria-checked')).toBe('false');
      expect(check.attributes('aria-checked')).toBe('false');
      expect(
        wrapper
          .find('[aria-label$="About $0.001 more on those turns."]')
          .exists()
      ).toBe(true);
    });

    it('saves both when turned on', async () => {
      const wrapper = await mountPage({ items: [item()] });
      await rowAction(wrapper, 'Edit');
      await wrapper
        .find('button[aria-label="Raise effort when this applies"]')
        .trigger('click');
      await wrapper
        .find('button[aria-label="Check twice before acting"]')
        .trigger('click');
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const [, value] = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      );
      expect(value.items[0]).toEqual(
        expect.objectContaining({ raise_effort: true, review_tools: true })
      );
    });
  });

  it('disables Save over 1,000 characters', async () => {
    const wrapper = await mountPage();
    await newPolicy(wrapper, 0);
    await wrapper.find('input[aria-label="Title"]').setValue('A');
    await wrapper.find('textarea#policy-do').setValue('x'.repeat(1001));
    expect(wrapper.text()).toContain('1,001 / 1,000');
    const save = wrapper.find(EDITOR).find('button[type="submit"]');
    expect(save.attributes('disabled')).toBeDefined();
  });

  describe('policy fields', () => {
    afterEach(() => {
      OBSERVATIONS.items = OBSERVATIONS_DEFAULT;
    });

    const open = async wrapper => {
      await newPolicy(wrapper, 3);
      await wrapper.find('input[aria-label="Title"]').setValue('Refunds');
      await wrapper.find('textarea#policy-do').setValue('Offer a refund.');
    };

    it('opens a v1 item with an empty When and Medium weight', async () => {
      const wrapper = await mountPage({ items: [item()] });
      await rowAction(wrapper, 'Edit');
      expect(wrapper.find('textarea#policy-when').element.value).toBe('');
      expect(selectValue(menuSelect(wrapper, 'Weight'))).toBe('medium');
      expect(selectValue(menuSelect(wrapper, 'Priority'))).toBe('0');
      expect(
        wrapper.find(EDITOR).find('#policy-when').attributes('placeholder')
      ).toContain('Leave empty to apply in every chat');
    });

    it('saves every new field', async () => {
      const wrapper = await mountPage({
        items: [item(), item({ id: 'other', title: 'Other' })],
      });
      await rowAction(wrapper, 'Edit');
      await wrapper
        .find('textarea#policy-when')
        .setValue('Asks for money back');
      await pickOption(menuSelect(wrapper, 'Weight'), 'high');
      await pickOption(menuSelect(wrapper, 'Priority'), 3);
      await wrapper
        .find('input[aria-label="Labels"]')
        .setValue('refund, billing');
      await wrapper.find('input[type="checkbox"][value="o1"]').setValue(true);
      await wrapper.find('input[type="checkbox"][value="s1"]').setValue(true);
      await buttonByText(wrapper, 'Add link').trigger('click');
      await pickOption(menuSelect(wrapper, 'Link type'), 'overrides');
      await pickOption(menuSelect(wrapper, 'Policy'), 'other');
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const [section, value] = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      );
      expect(section).toBe('guidance');
      expect(value.items[0]).toEqual(
        expect.objectContaining({
          id: 'abc',
          when: 'Asks for money back',
          weight: 'high',
          priority: 3,
          labels: ['refund', 'billing'],
          links: [{ kind: 'overrides', target: 'other' }],
          observation_ids: ['o1'],
          saved_reply_ids: ['s1'],
        })
      );
    });

    it('refuses a one-character label, which the inbox cannot hold', async () => {
      const wrapper = await mountPage({ items: [item()] });
      await rowAction(wrapper, 'Edit');
      const input = wrapper.find('input[aria-label="Labels"]');
      await input.setValue('a, refund');
      expect(wrapper.text()).toContain('2 to 30 characters');
      await input.setValue('ab, refund');
      expect(wrapper.text()).not.toContain('2 to 30 characters');
    });

    it('lists switched-off observations and marks them off', async () => {
      const wrapper = await mountPage();
      await open(wrapper);
      expect(wrapper.find('input[value="o1"]').exists()).toBe(true);
      const off = wrapper.find('input[value="o2"]');
      expect(off.exists()).toBe(true);
      expect(off.element.closest('label').textContent).toContain('(off)');
    });

    it('keeps switched-off references and drops deleted ones', async () => {
      const wrapper = await mountPage({
        items: [item({ observation_ids: ['o2', 'gone', 'o1'] })],
      });
      await rowAction(wrapper, 'Edit');
      expect(wrapper.find('input[value="o2"]').element.checked).toBe(true);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const value = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      )[1];
      expect(value.items[0].observation_ids).toEqual(['o2', 'o1']);
    });

    it('drops links to policies that are gone when the editor opens', async () => {
      const wrapper = await mountPage({
        items: [item({ links: [{ kind: 'needs', target: 'gone' }] })],
      });
      await rowAction(wrapper, 'Edit');
      expect(menuSelect(wrapper, 'Link type').exists()).toBe(false);
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const value = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      )[1];
      expect(value.items[0].links).toEqual([]);
    });

    it('says when there are more than five labels', async () => {
      const wrapper = await mountPage();
      await open(wrapper);
      await wrapper
        .find('input[aria-label="Labels"]')
        .setValue('a, b, c, d, e, f');
      const text = wrapper.find(EDITOR).text();
      expect(text).toContain('A policy can have 5 labels at most.');
      expect(text).not.toContain('Use lowercase letters');
    });

    it('names the weight and labels on the row in words', async () => {
      const wrapper = await mountPage({
        items: [item({ weight: 'high', labels: ['refund'], priority: 2 })],
      });
      expect(wrapper.text()).toContain('High priority');
      expect(wrapper.text()).toContain('refund');
    });

    it('blocks a label with spaces and shows why', async () => {
      const wrapper = await mountPage();
      await open(wrapper);
      await wrapper.find('input[aria-label="Labels"]').setValue('bad label');
      expect(wrapper.find(EDITOR).text()).toContain(
        'Use lowercase letters, numbers, dashes and underscores (2 to 30 characters).'
      );
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    });

    it('removing a link does not save', async () => {
      const wrapper = await mountPage({
        items: [
          item({ links: [{ kind: 'needs', target: 'other' }] }),
          item({ id: 'other', title: 'Other' }),
        ],
      });
      await rowAction(wrapper, 'Edit');
      await wrapper.find('button[aria-label="Remove link"]').trigger('click');
      await flushPromises();
      expect(menuSelect(wrapper, 'Link type').exists()).toBe(false);
      expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    });

    it('disables unchecked boxes once five are checked', async () => {
      const many = Array.from({ length: 6 }, (_, n) => ({
        id: `o${n}`,
        title: `Obs ${n}`,
        condition: 'c',
        enabled: true,
      }));
      OBSERVATIONS.items = many;
      const wrapper = await mountPage();
      await open(wrapper);
      for (let n = 0; n < 5; n += 1) {
        // eslint-disable-next-line no-await-in-loop
        await wrapper.find(`input[value="o${n}"]`).setValue(true);
      }
      expect(wrapper.find('input[value="o5"]').element.disabled).toBe(true);
      expect(wrapper.find('input[value="o0"]').element.disabled).toBe(false);
    });

    it('drops stale reference ids when the editor opens', async () => {
      const stale = ['g1', 'g2', 'g3', 'g4', 'g5'];
      const wrapper = await mountPage({
        items: [item({ observation_ids: [...stale, 'o1'] })],
      });
      await rowAction(wrapper, 'Edit');
      expect(
        wrapper
          .find(EDITOR)
          .find('button[type="submit"]')
          .attributes('disabled')
      ).toBeUndefined();
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const value = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      )[1];
      expect(value.items[0].observation_ids).toEqual(['o1']);
    });

    it('keeps references when the pickers have not loaded', async () => {
      const refs = item({ observation_ids: ['o1'], saved_reply_ids: ['s1'] });
      const wrapper = await mountPage({ items: [refs] }, [
        'observations',
        'saved_replies',
      ]);
      await rowAction(wrapper, 'Edit');
      await wrapper.find('form').trigger('submit');
      await flushPromises();
      const value = aiAgentAPI.updateTrainSection.mock.calls.find(
        c => c[0] === 'guidance'
      )[1];
      expect(value.items[0].observation_ids).toEqual(['o1']);
      expect(value.items[0].saved_reply_ids).toEqual(['s1']);
    });
  });
});
