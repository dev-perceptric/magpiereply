import { inject, onMounted } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { routes } from '../aiAgent.routes';
import AgentLayout from '../AgentLayout.vue';
import PublishBar from '../components/PublishBar.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    overview: vi.fn(),
    train: vi.fn(),
    publishTrain: vi.fn(),
  },
}));
// The routes table imports every page; the pages aren't what these tests are about.
vi.mock('../pages/Overview.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Content.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Data.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Guidance.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Attributes.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Escalation.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Procedures.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Tests.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Channels.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Performance.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Traces.vue', () => ({ default: { template: '<div />' } }));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));

// A page with an edit still waiting: it answers the publish with whether its save worked.
const pageWhoseSave = worked => ({
  template: '<div />',
  setup() {
    const { onBeforePublish } = inject('aiAgent');
    onMounted(() => onBeforePublish(async () => worked));
  },
});

const mountLayout = async page => {
  aiAgentAPI.show.mockResolvedValue({
    data: { available: true, connected: true, inboxes: [] },
  });
  aiAgentAPI.overview.mockResolvedValue({
    data: {
      needs: [
        {
          kind: 'unpublished',
          title: "Changes aren't live yet",
          detail: '',
          link: 'train',
        },
      ],
    },
  });
  aiAgentAPI.train.mockResolvedValue({ data: { unpublished: ['guidance'] } });
  aiAgentAPI.publishTrain.mockReset();
  aiAgentAPI.publishTrain.mockResolvedValue({
    data: { published: ['guidance'], unpublished: [] },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/ai-agent',
        component: AgentLayout,
        children: [
          ['', 'ai_agent_overview'],
          ['content', 'ai_agent_content'],
          ['data', 'ai_agent_data'],
          ['guidance', 'ai_agent_guidance'],
          ['attributes', 'ai_agent_attributes'],
          ['escalation', 'ai_agent_escalation'],
          ['procedures', 'ai_agent_procedures'],
          ['tests', 'ai_agent_tests'],
          ['channels', 'ai_agent_channels'],
          ['performance', 'ai_agent_performance'],
        ].map(([path, name]) => ({ path, name, component: page })),
      },
    ],
  });
  router.push('/ai-agent/guidance');
  await router.isReady();
  const wrapper = mount(
    { template: '<router-view />' },
    {
      global: {
        plugins: [router],
        stubs: { TryPanel: true, SidePanel: true },
      },
    }
  );
  await flushPromises();
  return wrapper;
};

describe('AgentLayout on a phone', () => {
  it('leaves room under the page for the fixed menu button', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    const classes = wrapper.find('main').classes();
    expect(classes).toContain('pb-24');
    expect(classes).toContain('md:pb-6');
  });
});

describe('AgentLayout Try Magpie on a wide screen', () => {
  const tryButton = wrapper =>
    wrapper
      .findAll('aside button')
      .find(button => button.text() === 'Try Magpie');
  // v-show hides the panel with an inline style; the test page isn't attached, so isVisible can't tell.
  const isShown = aside =>
    !(aside.attributes('style') || '').includes('display: none');
  const dockedPanel = wrapper =>
    wrapper
      .findAll('aside')
      .find(aside => aside.find('try-panel-stub').exists());

  beforeEach(() => {
    localStorage.clear();
    window.matchMedia = vi.fn(query => ({
      matches: query === '(min-width: 1280px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    delete window.matchMedia;
  });

  it('starts closed, so the page keeps its width', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    expect(isShown(dockedPanel(wrapper))).toBe(false);
    expect(tryButton(wrapper).exists()).toBe(true);
  });

  it('opens beside the page and closes again', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    await tryButton(wrapper).trigger('click');
    await flushPromises();
    expect(isShown(dockedPanel(wrapper))).toBe(true);
    expect(tryButton(wrapper)).toBeUndefined();

    wrapper.findComponent({ name: 'TryPanel' }).vm.$emit('close');
    await flushPromises();
    expect(isShown(dockedPanel(wrapper))).toBe(false);
  });

  it('stays open on the next visit once opened', async () => {
    const first = await mountLayout(pageWhoseSave(true));
    await tryButton(first).trigger('click');
    await flushPromises();
    first.unmount();
    const wrapper = await mountLayout(pageWhoseSave(true));
    expect(isShown(dockedPanel(wrapper))).toBe(true);
  });
});

describe('AgentLayout publishing', () => {
  it('names the unpublished sections in the bar', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    expect(wrapper.findComponent(PublishBar).text()).toContain(
      "Changes in Guidance aren't live yet."
    );
  });

  it('publishes after the page has saved its waiting edits', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    wrapper.findComponent(PublishBar).vm.$emit('publish');
    await flushPromises();
    expect(aiAgentAPI.publishTrain).toHaveBeenCalledTimes(1);
  });

  it('does not publish when the waiting edits failed to save', async () => {
    const wrapper = await mountLayout(pageWhoseSave(false));
    wrapper.findComponent(PublishBar).vm.$emit('publish');
    await flushPromises();
    expect(aiAgentAPI.publishTrain).not.toHaveBeenCalled();
  });
});

describe('AI Agent routes', () => {
  const makeRouter = () =>
    createRouter({ history: createMemoryHistory(), routes });

  it('redirects /ai-agent/behavior to guidance', async () => {
    const router = makeRouter();
    await router.push('/app/accounts/1/ai-agent/behavior');
    expect(router.currentRoute.value.name).toBe('ai_agent_guidance');
  });

  it('redirects /ai-agent/knowledge to content and keeps the query', async () => {
    const router = makeRouter();
    await router.push('/app/accounts/1/ai-agent/knowledge?source=3');
    expect(router.currentRoute.value.name).toBe('ai_agent_content');
    expect(router.currentRoute.value.query).toEqual({ source: '3' });
  });
});
