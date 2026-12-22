import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ChangeReview from '../components/ChangeReview.vue';
import { change, policy, source } from './changes';

withFullI18n();

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ({ value: [{ id: 4, name: 'Website chat' }] }),
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { trainSection: vi.fn() },
}));

const Blank = { render: () => null };
const mountReview = async (changes, props = {}) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:accountId/review', name: 'ai_agent_review', component: Blank },
      {
        path: '/:accountId/sessions/:conversationId',
        name: 'ai_agent_session',
        component: Blank,
      },
    ],
  });
  await router.push('/3/review');
  return mount(ChangeReview, {
    props: { changes, ...props },
    attachTo: document.body,
    global: { plugins: [router] },
  });
};

const rows = wrapper => wrapper.findAll('[data-test="change"]');
const button = (within, label) =>
  within.findAll('button').find(b => b.text() === label);
const drafts = {
  guidance: {
    items: [policy({ id: 'p2', title: 'Shipping' }), policy({ id: 'p3' })],
  },
  observations: { items: [{ id: 'o1', title: 'Angry', enabled: true }] },
  saved_replies: { items: [{ id: 'r1', text: 'Hi\nthere', enabled: true }] },
};

describe('ChangeReview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    aiAgentAPI.trainSection.mockImplementation(async section => ({
      data: { draft: { value: drafts[section] } },
    }));
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('groups drafts by page', async () => {
    const wrapper = await mountReview([
      change({
        id: 1,
        section: 'tests',
        value: {
          question: 'Do you ship abroad?',
          expected: 'Yes, everywhere.',
        },
      }),
      change({ id: 2 }),
      change({
        id: 3,
        section: 'agent',
        op: 'update',
        item_id: null,
        value: { persona: 'Calm' },
        before: { persona: '' },
      }),
      change({
        id: 4,
        section: 'basics',
        op: 'update',
        item_id: null,
        value: { tone: 'formal' },
        before: { tone: 'warm' },
      }),
    ]);
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual([
      'Agent',
      'Policies',
      'Tests',
    ]);
    expect(rows(wrapper).map(row => row.attributes('data-change'))).toEqual([
      '4',
      '3',
      '2',
      '1',
    ]);
    expect(wrapper.text()).toContain('Do you ship abroad?');
    expect(wrapper.text()).toContain('Your refund page says this.');
  });

  it('shows conflicts on a draft', async () => {
    const wrapper = await mountReview([
      change({
        conflicts: [
          {
            item_id: 'p9',
            title: 'Refund window',
            reason: 'Same name as one you have.',
          },
        ],
      }),
    ]);
    const conflict = wrapper.find('[data-test="conflict"]');
    expect(conflict.text()).toContain('Refund window');
    expect(conflict.text()).toContain('Same name as one you have.');
  });

  it('shows before and after for an update, and only what changes', async () => {
    const wrapper = await mountReview([
      change({
        op: 'update',
        before: policy(),
        value: policy({
          text: 'Refunds take 3 days.',
          weight: 'high',
          labels: ['vip', 'money'],
        }),
      }),
    ]);
    const field = name => wrapper.find(`[data-field="${name}"]`).text();
    expect(field('text')).toBe(
      'DoBeforeRefunds take 5 days.AfterRefunds take 3 days.'
    );
    expect(field('weight')).toContain('BeforeMediumAfterHigh');
    expect(field('labels')).toContain('BeforeNothingAftervip, money');
    expect(wrapper.find('[data-field="when"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-field]')).toHaveLength(3);
  });

  const textOf = (wrapper, field) =>
    wrapper.find(`[data-field="${field}"] dd`).text();

  it('shows every setting a new policy changes from the usual', async () => {
    const wrapper = await mountReview([
      change({
        value: policy({
          weight: 'high',
          priority: 40,
          raise_effort: true,
          labels: ['billing', 'vip'],
          links: [
            { kind: 'overrides', target: 'p2' },
            { kind: 'never_with', target: 'p3' },
          ],
          observation_ids: ['o1'],
          saved_reply_ids: ['r1'],
          enabled: false,
        }),
      }),
    ]);
    await flushPromises();
    expect(textOf(wrapper, 'weight')).toBe('High');
    expect(textOf(wrapper, 'priority')).toBe('40');
    expect(textOf(wrapper, 'raise_effort')).toBe('On');
    expect(textOf(wrapper, 'labels')).toBe('billing, vip');
    expect(textOf(wrapper, 'links')).toBe(
      'Takes priority over: Shipping\nNever together with: Refunds'
    );
    expect(textOf(wrapper, 'observation_ids')).toBe('Angry');
    expect(textOf(wrapper, 'saved_reply_ids')).toBe('Hi');
    expect(textOf(wrapper, 'enabled')).toBe('Off');
    expect(wrapper.find('[data-field="review_tools"]').exists()).toBe(false);
  });

  it('leaves the usual settings out and loads no lists for them', async () => {
    const wrapper = await mountReview([change()]);
    await flushPromises();
    expect(
      wrapper.findAll('[data-field]').map(field => field.attributes())
    ).toMatchObject([{ 'data-field': 'when' }, { 'data-field': 'text' }]);
    expect(aiAgentAPI.trainSection).not.toHaveBeenCalled();
  });

  it('names the policies an update links to, even one on this review', async () => {
    const before = policy({ links: [{ kind: 'needs', target: 'gone' }] });
    const wrapper = await mountReview([
      change({
        op: 'update',
        before,
        value: { ...before, links: [{ kind: 'also_apply', target: 'p9' }] },
      }),
      change({ id: 2, value: policy({ id: 'p9', title: 'Late orders' }) }),
    ]);
    await flushPromises();
    const sides = wrapper.findAll('[data-field="links"] dd p');
    expect(sides.map(side => side.text())).toEqual([
      'Only when: Something deleted since',
      'Also apply: Late orders',
    ]);
  });

  it('names the channels a procedure runs in', async () => {
    const wrapper = await mountReview([
      change({
        section: 'procedures',
        value: {
          id: 'x1',
          title: 'Refund',
          when: 'Asked',
          steps: [],
          inbox_ids: [4],
          enabled: true,
        },
      }),
    ]);
    await flushPromises();
    expect(textOf(wrapper, 'inbox_ids')).toBe('Website chat');
  });

  it('counts what is picked when the names cannot load', async () => {
    aiAgentAPI.trainSection.mockRejectedValue(new Error('down'));
    const wrapper = await mountReview([
      change({
        value: policy({ links: [{ kind: 'needs', target: 'p2' }] }),
      }),
    ]);
    await flushPromises();
    expect(textOf(wrapper, 'links')).toBe('1 picked');
  });

  it('shows the steps of a procedure, branches included', async () => {
    const wrapper = await mountReview([
      change({
        section: 'procedures',
        value: {
          id: 'pr1',
          title: 'Refund',
          when: 'Someone wants a refund',
          enabled: true,
          inbox_ids: 'all',
          steps: [
            {
              id: 's1',
              kind: 'condition',
              text: 'the order is older than 30 days',
              then: [{ id: 's2', kind: 'hand_off', text: 'Ask billing' }],
              otherwise: [{ id: 's3', kind: 'instruction', text: 'Refund it' }],
            },
          ],
        },
      }),
    ]);
    expect(wrapper.findAll('[data-test="step"]').map(s => s.text())).toEqual([
      'If the order is older than 30 days',
      'Ask billing',
      'Otherwise',
      'Refund it',
    ]);
  });

  it('keeps and drops one draft', async () => {
    const wrapper = await mountReview([change()]);
    await button(wrapper, 'Keep').trigger('click');
    await button(wrapper, 'Drop').trigger('click');
    expect(wrapper.emitted('keep')).toEqual([[change()]]);
    expect(wrapper.emitted('drop')).toEqual([[change()]]);
  });

  it('shows what was decided and offers nothing more', async () => {
    const wrapper = await mountReview([
      change({ status: 'kept' }),
      change({ id: 2, status: 'dropped' }),
    ]);
    const [kept, dropped] = rows(wrapper);
    expect(kept.text()).toContain('Kept');
    expect(dropped.text()).toContain('Dropped');
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('holds the buttons while a draft is being saved', async () => {
    const wrapper = await mountReview([change()], { saving: 1 });
    expect(wrapper.findAll('button').every(b => b.element.disabled)).toBe(true);
  });

  it('shows why a draft could not be kept, on its own row', async () => {
    const wrapper = await mountReview([change(), change({ id: 2 })], {
      changeErrors: { 2: 'This changed after the draft was made.' },
    });
    const [first, second] = rows(wrapper);
    expect(first.find('[role="alert"]').exists()).toBe(false);
    expect(second.find('[role="alert"]').text()).toBe(
      'This changed after the draft was made.'
    );
  });

  it('edit opens the policy editor with its category and lists and keeps the edited value', async () => {
    const wrapper = await mountReview([
      change({
        value: policy({
          links: [{ kind: 'needs', target: 'p2' }],
          observation_ids: ['o1'],
        }),
      }),
    ]);
    await button(wrapper, 'Edit').trigger('click');
    await flushPromises();
    const editor = wrapper.findComponent({ name: 'GuidanceEditor' });
    expect(editor.props('category')).toBe('other');
    expect(editor.props('policies').map(p => p.id)).toEqual(['p2', 'p3']);
    expect(editor.props('observations')).toEqual([
      { id: 'o1', title: 'Angry', enabled: true },
    ]);
    expect(editor.props('savedReplies')).toEqual([
      { id: 'r1', title: 'Hi', enabled: true },
    ]);
    await wrapper.find('[id^="policy-do"]').setValue('Refunds take 3 days.');
    await wrapper.find('[id^="policy-form"]').trigger('submit');
    const [[kept, value]] = wrapper.emitted('keep');
    expect(kept.id).toBe(1);
    expect(value).toEqual(
      policy({
        text: 'Refunds take 3 days.',
        links: [{ kind: 'needs', target: 'p2' }],
        observation_ids: ['o1'],
      })
    );
  });

  it('saves the editor whose Save was pressed when two are open', async () => {
    const wrapper = await mountReview([
      change(),
      change({ id: 2, value: policy({ id: 'aiPolicy02', title: 'Returns' }) }),
    ]);
    const second = wrapper.find('[data-change="2"]');
    await button(rows(wrapper)[0], 'Edit').trigger('click');
    await button(second, 'Edit').trigger('click');
    await flushPromises();
    await button(second, 'Save').trigger('click');
    expect(wrapper.emitted('keep').map(([kept]) => kept.id)).toEqual([2]);
    const ids = wrapper.findAll('[id]').map(node => node.attributes('id'));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not open the policy editor without the lists it checks links against', async () => {
    aiAgentAPI.trainSection.mockRejectedValue(new Error('offline'));
    const wrapper = await mountReview([change()]);
    await button(wrapper, 'Edit').trigger('click');
    await flushPromises();
    expect(wrapper.find('[id^="policy-form"]').exists()).toBe(false);
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Something went wrong. Try again in a moment.'
    );
  });

  it('tries again when the lists for an editor could not load', async () => {
    aiAgentAPI.trainSection.mockRejectedValue(new Error('offline'));
    const wrapper = await mountReview([change()]);
    await button(wrapper, 'Edit').trigger('click');
    await flushPromises();
    aiAgentAPI.trainSection.mockImplementation(async section => ({
      data: { draft: { value: drafts[section] } },
    }));
    await button(wrapper, 'Try again').trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.find('[id^="policy-form"]').exists()).toBe(true);
  });

  it('goes back to the draft when an editor could not open', async () => {
    aiAgentAPI.trainSection.mockRejectedValue(new Error('offline'));
    const wrapper = await mountReview([change()]);
    await button(wrapper, 'Edit').trigger('click');
    await flushPromises();
    await button(wrapper, 'Cancel').trigger('click');
    expect(button(wrapper, 'Keep')).toBeDefined();
  });

  it('edits the agent persona and a test question in place', async () => {
    const wrapper = await mountReview([
      change({
        section: 'agent',
        op: 'update',
        item_id: null,
        value: { persona: 'Calm' },
        before: { persona: '' },
      }),
      change({
        id: 2,
        section: 'tests',
        value: { question: 'Ship abroad?', expected: 'Yes.' },
      }),
      change({
        id: 3,
        section: 'escalation',
        value: { id: 'e1', text: 'Ask for a person', enabled: true },
      }),
    ]);
    const edit = async (id, values) => {
      const row = wrapper.find(`[data-change="${id}"]`);
      await button(row, 'Edit').trigger('click');
      await flushPromises();
      const fields = row.findAll('textarea');
      expect(fields).toHaveLength(values.length);
      await Promise.all(values.map((v, i) => fields[i].setValue(v)));
      await row.find('form').trigger('submit');
    };
    await edit(1, ['Calm and patient']);
    await edit(2, ['Ship to Norway?', 'Yes, in 4 days.']);
    await edit(3, ['Hand over when asked']);
    expect(wrapper.emitted('keep').map(([, value]) => value)).toEqual([
      { persona: 'Calm and patient' },
      { question: 'Ship to Norway?', expected: 'Yes, in 4 days.' },
      { id: 'e1', text: 'Hand over when asked', enabled: true },
    ]);
  });

  it('offers no edit for a procedure, a removal or name and tone', async () => {
    const wrapper = await mountReview([
      change({
        section: 'procedures',
        value: { id: 'pr1', title: 'Refund', when: 'x', steps: [] },
      }),
      change({ id: 2, op: 'remove', value: null, before: policy() }),
      change({
        id: 3,
        section: 'basics',
        op: 'update',
        value: { tone: 'warm' },
        before: { tone: 'formal' },
      }),
    ]);
    expect(rows(wrapper)).toHaveLength(3);
    expect(button(wrapper, 'Edit')).toBeUndefined();
    expect(wrapper.find('[data-change="2"]').text()).toContain('Refunds');
  });

  it('links its sources, and shows an unsafe address as text', async () => {
    const wrapper = await mountReview([
      change({
        sources: [
          source(),
          // eslint-disable-next-line no-script-url
          source({ title: 'Bad page', url: 'javascript:alert(1)' }),
          source({
            kind: 'conversation',
            title: 'Conversation 41',
            url: null,
            conversation_id: 41,
          }),
          source({
            kind: 'turn',
            title: 'A reply',
            url: null,
            conversation_id: 41,
            turn_id: 9,
          }),
          source({ kind: 'request', title: 'Your request', url: null }),
        ],
      }),
    ]);
    const links = wrapper.findAll('[data-test="sources"] a');
    expect(links.map(l => [l.text(), l.attributes('href')])).toEqual([
      ['Refund policy', 'https://example.com/refunds'],
      ['Conversation 41', '/app/accounts/3/conversations/41'],
      ['A reply', '/3/sessions/41#turn-9'],
    ]);
    expect(links[0].attributes('target')).toBe('_blank');
    expect(links[0].attributes('rel')).toBe('noopener noreferrer');
    expect(wrapper.find('[data-test="sources"]').text()).toContain('Bad page');
    expect(wrapper.find('[data-test="sources"]').text()).toContain(
      'Your request'
    );
  });

  it('has its own Keep all and Drop all where there is no page header', async () => {
    const full = await mountReview([change()]);
    expect(button(full, 'Keep all')).toBeUndefined();
    const wrapper = await mountReview([change()], { compact: true });
    await button(wrapper, 'Keep all').trigger('click');
    await button(wrapper, 'Drop all').trigger('click');
    expect(wrapper.emitted('keepAll')).toHaveLength(1);
    expect(wrapper.emitted('dropAll')).toHaveLength(1);
  });

  it('never lets an editor submit or close the dialog around it', async () => {
    const submitted = vi.fn();
    const wrapper = await mountReview([
      change({
        section: 'escalation',
        value: { id: 'e1', text: 'Ask for a person', enabled: true },
      }),
    ]);
    document.body.addEventListener('submit', submitted);
    await button(wrapper, 'Edit').trigger('click');
    await flushPromises();
    await wrapper.find('form').trigger('submit');
    expect(submitted).not.toHaveBeenCalled();
    document.body.removeEventListener('submit', submitted);

    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    wrapper.find('textarea').element.dispatchEvent(escape);
    await flushPromises();
    expect(escape.defaultPrevented).toBe(true);
    expect(wrapper.find('textarea').exists()).toBe(false);
  });
});
