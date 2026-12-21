import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Procedures from '../pages/Procedures.vue';
import { statText } from './statText';
import { menuSelect, pickOption } from './menuSelect';

withFullI18n();

vi.mock('dashboard/composables/store');
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    itemStats: vi.fn(),
  },
}));

const Blank = { render: () => null };
const step = (id = 's1') => ({ id, kind: 'instruction', text: 'Say hi' });
const item = (id, over = {}) => ({
  id,
  title: `Procedure ${id}`,
  when: `when ${id}`,
  steps: [step()],
  enabled: true,
  inbox_ids: 'all',
  ...over,
});

const reply = (items, live, problems = {}) => ({
  data: {
    draft: { value: { items }, updated_at: 't1' },
    live: { value: { items: live }, updated_at: 't0' },
    unpublished: true,
    teams: [],
    problems,
  },
});

const mountPage = async (items, live, problems, failure = null) => {
  useMapGetter.mockReturnValue(
    ref([
      { id: 1, name: 'Website chat' },
      { id: 2, name: 'Support email' },
    ])
  );
  aiAgentAPI.trainSection.mockResolvedValue(reply(items, live, problems));
  if (failure) aiAgentAPI.trainSection.mockRejectedValue(failure);
  aiAgentAPI.updateTrainSection.mockImplementation(async (name, saved) =>
    reply(saved.items, [])
  );
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'ai_agent_procedures', component: Procedures },
      { path: '/p/:procedureId', name: 'ai_agent_procedure', component: Blank },
      { path: '/data', name: 'ai_agent_data', component: Blank },
    ],
  });
  router.push('/');
  await router.isReady();
  const wrapper = mount(Procedures, {
    global: {
      plugins: [router],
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
  return { wrapper, router };
};

const rows = wrapper => wrapper.findAll('[data-test="procedure"]');
const statuses = wrapper =>
  rows(wrapper).map(row => row.find('[data-test="status"]').text());

describe('Procedures page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the empty state with New procedure', async () => {
    const { wrapper } = await mountPage([], []);
    expect(wrapper.text()).toContain('Get started with Procedures');
    expect(wrapper.text()).toContain('Write the steps in plain words');
    expect(
      wrapper.findAll('button').some(b => b.text() === 'New procedure')
    ).toBe(true);
  });

  it('loads stats for its kind once and shows them on the matching row', async () => {
    aiAgentAPI.itemStats.mockResolvedValue({
      data: { items: { a: { used: 5, solved: 80, handed_off: 20 } }, days: 28 },
    });
    const { wrapper } = await mountPage([item('a'), item('b')], []);
    expect(aiAgentAPI.itemStats).toHaveBeenCalledTimes(1);
    expect(aiAgentAPI.itemStats).toHaveBeenCalledWith('procedure');
    expect(statText(rows(wrapper)[0])).toContain(
      'Used 5 · Solved 80% · Handed off 20%'
    );
    expect(statText(rows(wrapper)[1])).toContain(
      'Used 0 · Solved -- · Handed off --'
    );
  });

  it('shows -- on every procedure when stats fail, without an alert', async () => {
    aiAgentAPI.itemStats.mockRejectedValue(new Error('down'));
    const { wrapper } = await mountPage([item('a')], []);
    expect(statText(rows(wrapper)[0])).toContain(
      'Used -- · Solved -- · Handed off --'
    );
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('labels each procedure with its status', async () => {
    const items = [
      item('a'),
      item('b', { when: 'changed' }),
      item('c'),
      item('d', { enabled: false }),
    ];
    const live = [item('a'), item('b'), item('d')];
    const { wrapper } = await mountPage(items, live);
    expect(statuses(wrapper)).toEqual([
      'Live',
      'Changed',
      'Not published',
      'Off',
    ]);
  });

  it('shows channels and the problem count', async () => {
    const { wrapper } = await mountPage(
      [item('a', { inbox_ids: [2] }), item('b')],
      [],
      { a: [{ stepId: 's1', message: 'x' }] }
    );
    const [first, second] = rows(wrapper);
    expect(first.text()).toContain('Support email');
    expect(first.text()).toContain('1 problem');
    expect(second.text()).toContain('All channels');
    expect(second.text()).not.toContain('problem');
  });

  it('filters by channel', async () => {
    const { wrapper } = await mountPage(
      [
        item('all'),
        item('one', { inbox_ids: [1] }),
        item('two', { inbox_ids: [2] }),
      ],
      []
    );
    await pickOption(menuSelect(wrapper, 'Channel'), 2);
    expect(rows(wrapper).map(r => r.text())).toEqual([
      expect.stringContaining('Procedure all'),
      expect.stringContaining('Procedure two'),
    ]);
  });

  it('filters by search and status', async () => {
    const { wrapper } = await mountPage(
      [item('a', { title: 'Refunds' }), item('b', { title: 'Shipping' })],
      [item('a', { title: 'Refunds' })]
    );
    await wrapper.find('input[type="search"]').setValue('ship');
    expect(rows(wrapper)).toHaveLength(1);
    await wrapper.find('input[type="search"]').setValue('');
    await pickOption(menuSelect(wrapper, 'Status'), 'live');
    expect(rows(wrapper)).toHaveLength(1);
    expect(statText(rows(wrapper)[0])).toContain('Refunds');
  });

  it('New procedure saves a draft and opens it', async () => {
    const { wrapper, router } = await mountPage([], []);
    await wrapper
      .findAll('button')
      .find(b => b.text() === 'New procedure')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateTrainSection).toHaveBeenCalledWith(
      'procedures',
      {
        items: [
          expect.objectContaining({
            title: 'Untitled procedure',
            enabled: false,
            inbox_ids: 'all',
            steps: [expect.objectContaining({ kind: 'instruction', text: '' })],
          }),
        ],
      },
      expect.anything()
    );
    expect(router.currentRoute.value.name).toBe('ai_agent_procedure');
  });

  it('asks for the checker results again after New, so the problem count shows without a reload', async () => {
    const { wrapper } = await mountPage([], []);
    aiAgentAPI.trainSection.mockClear();
    await wrapper
      .findAll('button')
      .find(b => b.text() === 'New procedure')
      .trigger('click');
    await flushPromises();
    expect(aiAgentAPI.trainSection).toHaveBeenCalledWith('procedures');
  });

  it('shows the error when the procedures cannot be checked', async () => {
    const message = "We couldn't check your procedures. Try again in a moment.";
    const { wrapper } = await mountPage(
      [],
      [],
      {},
      {
        response: { data: { error: message } },
      }
    );
    expect(wrapper.find('[role="alert"]').text()).toBe(message);
  });

  it('opens the data connectors', async () => {
    const { wrapper, router } = await mountPage([], []);
    await wrapper
      .findAll('button')
      .find(b => b.text() === 'Data connectors')
      .trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_data');
    expect(router.currentRoute.value.query.tab).toBe('connectors');
  });
});
