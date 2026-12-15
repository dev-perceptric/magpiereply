import { inject, onMounted } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import AgentLayout from '../AgentLayout.vue';
import PublishBar from '../components/PublishBar.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    overview: vi.fn(),
    publishBehavior: vi.fn(),
  },
}));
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
          title: "Behavior changes aren't live yet",
          detail: '',
          link: 'behavior',
        },
      ],
    },
  });
  aiAgentAPI.publishBehavior.mockReset();
  aiAgentAPI.publishBehavior.mockResolvedValue({ data: {} });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/ai-agent',
        component: AgentLayout,
        children: [
          ['', 'ai_agent_overview'],
          ['knowledge', 'ai_agent_knowledge'],
          ['behavior', 'ai_agent_behavior'],
          ['tests', 'ai_agent_tests'],
          ['channels', 'ai_agent_channels'],
          ['performance', 'ai_agent_performance'],
        ].map(([path, name]) => ({ path, name, component: page })),
      },
    ],
  });
  router.push('/ai-agent/behavior');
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

describe('AgentLayout publishing', () => {
  it('publishes after the page has saved its waiting edits', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    wrapper.findComponent(PublishBar).vm.$emit('publish');
    await flushPromises();
    expect(aiAgentAPI.publishBehavior).toHaveBeenCalledTimes(1);
  });

  it('does not publish when the waiting edits failed to save', async () => {
    const wrapper = await mountLayout(pageWhoseSave(false));
    wrapper.findComponent(PublishBar).vm.$emit('publish');
    await flushPromises();
    expect(aiAgentAPI.publishBehavior).not.toHaveBeenCalled();
  });
});
