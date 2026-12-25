import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Procedure from '../pages/Procedure.vue';
import { menuSelect, optionLabels, pickOption } from './menuSelect';

withFullI18n();

vi.mock('dashboard/composables/store');
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    apps: vi.fn(),
  },
}));

const Blank = { render: () => null };
const base = (over = {}) => ({
  id: 'p1',
  title: 'Refunds',
  when: 'The customer asks for a refund.',
  steps: [{ id: 's1', kind: 'instruction', text: 'Ask for the order number' }],
  enabled: true,
  inbox_ids: 'all',
  ...over,
});

let flushers;
let trainChanged;
const mountPage = async ({ procedure = base(), problems = {} } = {}) => {
  flushers = new Set();
  trainChanged = ref(0);
  useMapGetter.mockReturnValue(ref([{ id: 1, name: 'Website chat' }]));
  aiAgentAPI.apps.mockResolvedValue({
    data: {
      apps: [
        { provider: 'stripe', name: 'Stripe', status: 'connected' },
        { provider: 'linear', name: 'Linear', status: 'not_connected' },
      ],
    },
  });
  // Like the server: a section read answers with what was saved last.
  let stored = { items: [procedure] };
  aiAgentAPI.trainSection.mockImplementation(async () => ({
    data: {
      draft: { value: stored, updated_at: 't1' },
      live: { value: { items: [] }, updated_at: null },
      unpublished: true,
      teams: ['billing', 'support'],
      problems,
    },
  }));
  aiAgentAPI.updateTrainSection.mockImplementation(async (name, saved) => {
    stored = saved;
    return {
      data: {
        draft: { value: saved, updated_at: 't2' },
        live: { value: { items: [] }, updated_at: null },
        unpublished: true,
      },
    };
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/p/:procedureId',
        name: 'ai_agent_procedure',
        component: Procedure,
      },
      { path: '/', name: 'ai_agent_procedures', component: Blank },
      { path: '/connectors', name: 'ai_agent_connectors', component: Blank },
    ],
  });
  router.push('/p/p1');
  await router.isReady();
  const wrapper = mount(
    { template: '<RouterView />' },
    {
      attachTo: document.body,
      global: {
        plugins: [router],
        stubs: {
          OnClickOutside: { template: '<div><slot /></div>' },
          TeleportWithDirection: { template: '<div><slot /></div>' },
        },
        provide: {
          aiAgent: {
            published: ref(0),
            trainChanged,
            reloadNeeds: vi.fn(),
            onBeforePublish: flush => {
              flushers.add(flush);
              return () => flushers.delete(flush);
            },
          },
        },
      },
    }
  );
  await flushPromises();
  return { wrapper, router };
};

const cards = wrapper => wrapper.findAll('[data-test="step"]');
const button = (wrapper, label) =>
  wrapper.findAll('button').find(b => b.text() === label);
const savedItem = () =>
  aiAgentAPI.updateTrainSection.mock.calls.at(-1)[1].items[0];

describe('Procedure editor', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    vi.clearAllMocks();
    document.body.innerHTML = '';
  });

  it('adds an If step with a Then branch and saves it', async () => {
    const { wrapper } = await mountPage();
    await button(wrapper, 'Add step').trigger('click');
    const card = cards(wrapper)[1];
    await pickOption(menuSelect(card, 'Step type'), 'condition');
    await card.find('textarea').setValue('the charge is older than 30 days');
    await card.find('[data-test="then"]').find('button').trigger('click');
    const inner = card.find('[data-test="then"] [data-test="step"]');
    await pickOption(menuSelect(inner, 'Step type'), 'hand_off');
    await pickOption(menuSelect(inner, 'Team'), 'billing');
    await button(wrapper, 'Save').trigger('click');
    await flushPromises();
    expect(savedItem().steps[1]).toEqual({
      id: expect.any(String),
      kind: 'condition',
      text: 'the charge is older than 30 days',
      then: [
        { id: expect.any(String), kind: 'hand_off', text: '', team: 'billing' },
      ],
      otherwise: [],
    });
  });

  it('does not offer If inside a branch', async () => {
    const { wrapper } = await mountPage({
      procedure: base({
        steps: [
          {
            id: 's1',
            kind: 'condition',
            text: 'x',
            then: [{ id: 's2', kind: 'end', text: '' }],
            otherwise: [],
          },
        ],
      }),
    });
    const top = menuSelect(wrapper, 'Step type');
    const inner = menuSelect(wrapper.find('[data-test="then"]'), 'Step type');
    expect(await optionLabels(top)).toContain('If…');
    expect(await optionLabels(inner)).not.toContain('If…');
  });

  it('leaves out team and tool until they are picked', async () => {
    const { wrapper } = await mountPage();
    const card = cards(wrapper)[0];
    await pickOption(menuSelect(card, 'Step type'), 'tool');
    await pickOption(menuSelect(card, 'Step type'), 'hand_off');
    await button(wrapper, 'Save').trigger('click');
    await flushPromises();
    expect(savedItem().steps[0]).toEqual({
      id: 's1',
      kind: 'hand_off',
      text: 'Ask for the order number',
    });
  });

  it('only offers connected apps', async () => {
    const { wrapper } = await mountPage({
      procedure: base({ steps: [{ id: 's1', kind: 'tool', text: 'x' }] }),
    });
    const options = await optionLabels(menuSelect(wrapper, 'App'));
    expect(options).toContain('Stripe');
    expect(options).not.toContain('Linear');
  });

  it('shows checker problems on their steps', async () => {
    const { wrapper } = await mountPage({
      procedure: base({
        steps: [
          {
            id: 's1',
            kind: 'tool',
            text: 'Look up the charge',
            tool: 'stripe',
          },
        ],
      }),
      problems: {
        p1: [{ stepId: 's1', message: 'Connect Stripe to use this step.' }],
      },
    });
    expect(cards(wrapper)[0].classes()).toContain('outline-n-ruby-9');
    expect(wrapper.find('[data-test="problems"]').text()).toContain(
      'Connect Stripe to use this step.'
    );
  });

  it('limits steps to 30', async () => {
    const steps = Array.from({ length: 30 }, (_, i) => ({
      id: `s${i}`,
      kind: 'end',
      text: '',
    }));
    const { wrapper } = await mountPage({ procedure: base({ steps }) });
    expect(button(wrapper, 'Add step').attributes('disabled')).toBeDefined();
  });

  it('asks before leaving with unsaved changes', async () => {
    const { wrapper, router } = await mountPage();
    await wrapper.find('input[aria-label="Title"]').setValue('Returns');
    router.push('/');
    await flushPromises();
    expect(document.body.textContent).toContain('Leave without saving?');
    expect(router.currentRoute.value.name).toBe('ai_agent_procedure');
  });

  it('deletes the procedure after confirming and goes back to the list', async () => {
    const { wrapper, router } = await mountPage();
    await button(wrapper, 'Delete procedure').trigger('click');
    expect(document.body.textContent).toContain('Delete this procedure?');
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
    const confirm = Array.from(document.body.querySelectorAll('button'))
      .filter(b => b.textContent.trim() === 'Delete')
      .pop();
    confirm.click();
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'procedures',
      { items: [] },
      't1'
    );
    expect(router.currentRoute.value.name).toBe('ai_agent_procedures');
  });

  it('stays on the page when the delete is refused', async () => {
    const { wrapper, router } = await mountPage();
    aiAgentAPI.updateTrainSection.mockRejectedValue({
      response: { data: { error: 'Someone else changed this.' } },
    });
    await button(wrapper, 'Delete procedure').trigger('click');
    Array.from(document.body.querySelectorAll('button'))
      .filter(b => b.textContent.trim() === 'Delete')
      .pop()
      .click();
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_procedure');
  });

  it('leaves without asking when nothing changed', async () => {
    const { router } = await mountPage();
    await router.push('/');
    expect(router.currentRoute.value.name).toBe('ai_agent_procedures');
  });

  it('does not save discarded edits on a later publish', async () => {
    const { wrapper, router } = await mountPage();
    await wrapper.find('input[aria-label="Title"]').setValue('Discarded');
    router.push('/');
    await flushPromises();
    const leave = [...document.querySelectorAll('button')].find(
      b => b.textContent.trim() === 'Leave'
    );
    leave.click();
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_procedures');
    expect(flushers.size).toBe(0);
    aiAgentAPI.updateTrainSection.mockClear();
    await Promise.all([...flushers].map(flush => flush()));
    expect(aiAgentAPI.updateTrainSection).not.toHaveBeenCalled();
  });

  it('cannot delete the only top-level step', async () => {
    const { wrapper } = await mountPage();
    const remove = wrapper.find('button[aria-label="Delete step 1"]');
    expect(remove.attributes('disabled')).toBeDefined();
    await button(wrapper, 'Add step').trigger('click');
    expect(
      wrapper.find('button[aria-label="Delete step 1"]').attributes('disabled')
    ).toBeUndefined();
  });

  it('is not dirty after saving a title with a trailing space', async () => {
    const { wrapper } = await mountPage();
    await wrapper.find('input[aria-label="Title"]').setValue('Refund ');
    await button(wrapper, 'Save').trigger('click');
    await flushPromises();
    expect(savedItem().title).toBe('Refund');
    expect(button(wrapper, 'Save').attributes('disabled')).toBeDefined();
    expect(
      button(wrapper, 'Discard changes').attributes('disabled')
    ).toBeDefined();
  });

  it('saves its edits when the page is published', async () => {
    await mountPage();
    const title = document.querySelector('input[aria-label="Title"]');
    title.value = 'Returns';
    title.dispatchEvent(new Event('input'));
    await flushPromises();
    const results = await Promise.all([...flushers].map(flush => flush()));
    expect(results).not.toContain(false);
    expect(savedItem().title).toBe('Returns');
  });

  it('shows an AI change that was kept, unless you are part way through an edit', async () => {
    const { wrapper } = await mountPage();
    const title = () => wrapper.find('input[type="text"], input').element.value;
    const keepFromAi = async over => {
      await aiAgentAPI.updateTrainSection('procedures', {
        items: [base(over)],
      });
      trainChanged.value += 1;
      await flushPromises();
    };
    await keepFromAi({ title: 'Refunds by AI' });
    expect(title()).toBe('Refunds by AI');

    await wrapper.find('input[type="text"], input').setValue('My title');
    await keepFromAi({ title: 'Refunds again' });
    expect(title()).toBe('My title');
  });
});
