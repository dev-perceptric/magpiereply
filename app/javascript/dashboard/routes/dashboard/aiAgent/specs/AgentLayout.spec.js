import { inject, onMounted } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { emitter } from 'shared/helpers/mitt';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { routes } from '../aiAgent.routes';
import AgentLayout from '../AgentLayout.vue';
import AskAiDialog from '../components/AskAiDialog.vue';
import AgentNav from '../components/AgentNav.vue';
import PublishBar from '../components/PublishBar.vue';
import VersionChip from '../components/VersionChip.vue';
import SetupCard from '../components/SetupCard.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    overview: vi.fn(),
    train: vi.fn(),
    releases: vi.fn(),
    setup: vi.fn(),
    publishTrain: vi.fn(),
  },
}));
// The routes table imports every page; the pages aren't what these tests are about.
vi.mock('../pages/Overview.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Content.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Data.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Guidance.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Observations.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/SavedReplies.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Glossary.vue', () => ({ default: { template: '<div />' } }));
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
vi.mock('../pages/Performance.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('../pages/Sessions.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Session.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Spend.vue', () => ({ default: { template: '<div />' } }));
vi.mock('../pages/Review.vue', () => ({ default: { template: '<div />' } }));
vi.mock('dashboard/api/voiceAgents', () => ({
  default: {
    overview: vi.fn().mockResolvedValue({
      data: { status: 'not_enabled', agents: [], numbers: [] },
    }),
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

const SETUP_KEYS = ['channel_on', 'content', 'tone', 'preview', 'widget'];
const setupReply = doneCount => ({
  data: {
    steps: {
      channel_on: doneCount > 0,
      content: doneCount > 1,
      tone: doneCount > 2,
      preview: doneCount > 3,
    },
    widget: doneCount > 4,
  },
});

const storeWith = inboxes =>
  createStore({
    modules: {
      inboxes: { namespaced: true, getters: { getInboxes: () => inboxes } },
    },
  });

const mountLayout = async (page, options = {}) => {
  const {
    agentInboxes = [],
    storeInboxes = [],
    doneCount = 2,
    connected = true,
    live = 1,
    noTeam = false,
    unpublished = ['guidance'],
  } = options;
  aiAgentAPI.show.mockResolvedValue({
    data: { available: true, connected, inboxes: agentInboxes },
  });
  if (noTeam) {
    aiAgentAPI.setup.mockRejectedValue(new Error('404'));
  } else {
    aiAgentAPI.setup.mockResolvedValue(setupReply(doneCount));
  }
  aiAgentAPI.releases.mockResolvedValue({ data: { releases: [], live } });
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
  aiAgentAPI.train.mockResolvedValue({ data: { unpublished } });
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
          ['', 'ai_agent_get_started'],
          ['overview', 'ai_agent_overview'],
          ['train-with-ai', 'ai_agent_train_with_ai'],
          ['content', 'ai_agent_content'],
          ['answers', 'ai_agent_answers'],
          ['data', 'ai_agent_data'],
          ['connectors', 'ai_agent_connectors'],
          ['guidance', 'ai_agent_guidance'],
          ['observations', 'ai_agent_observations'],
          ['saved-replies', 'ai_agent_saved_replies'],
          ['agent', 'ai_agent_agent'],
          ['glossary', 'ai_agent_glossary'],
          ['tools', 'ai_agent_tools'],
          ['attributes', 'ai_agent_attributes'],
          ['escalation', 'ai_agent_escalation'],
          ['procedures', 'ai_agent_procedures'],
          ['tests', 'ai_agent_tests'],
          ['playground', 'ai_agent_playground'],
          ['deploy/:channel', 'ai_agent_deploy'],
          ['versions', 'ai_agent_versions'],
          ['settings/inboxes', 'settings_inbox_list'],
          ['performance', 'ai_agent_performance'],
          ['sessions', 'ai_agent_sessions'],
          ['spend', 'ai_agent_spend'],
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
        plugins: [router, storeWith(storeInboxes)],
        stubs: { PreviewPanel: true, SidePanel: true, AskAiDialog: true },
      },
    }
  );
  await flushPromises();
  return wrapper;
};

describe('AgentLayout sidebar', () => {
  beforeEach(() => localStorage.clear());

  it('shows the version chip with the unpublished sections', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    expect(wrapper.findComponent(VersionChip).props('unpublishedCount')).toBe(
      1
    );
  });

  it('tells the chip when nothing was ever published', async () => {
    const published = await mountLayout(pageWhoseSave(true));
    expect(published.findComponent(VersionChip).props('hasPublished')).toBe(
      true
    );
    const never = await mountLayout(pageWhoseSave(true), { live: null });
    expect(never.findComponent(VersionChip).props('hasPublished')).toBe(false);
  });

  it('shows the setup card to an account that has not connected Magpie yet', async () => {
    aiAgentAPI.overview.mockClear();
    const wrapper = await mountLayout(pageWhoseSave(true), {
      connected: false,
      doneCount: 0,
    });
    expect(aiAgentAPI.overview).not.toHaveBeenCalled();
    const card = wrapper.findComponent(SetupCard);
    expect(card.props('steps').every(step => !step.done)).toBe(true);
    expect(card.text()).toContain('0/5');
  });

  it('reads every step as not done when setup has no team yet', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), {
      connected: false,
      noTeam: true,
    });
    const card = wrapper.findComponent(SetupCard);
    expect(card.props('steps')).toHaveLength(5);
    expect(card.text()).toContain('0/5');
  });

  it('passes the setup steps in order, with the widget last', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), { doneCount: 2 });
    const steps = wrapper.findComponent(SetupCard).props('steps');
    expect(steps.map(step => step.key)).toEqual(SETUP_KEYS);
    expect(steps.map(step => step.done)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(wrapper.findComponent(SetupCard).text()).toContain(
      'Next: Set name and tone'
    );
  });

  it('hides the setup card once everything is set up', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), { doneCount: 5 });
    expect(wrapper.findComponent(SetupCard).find('div').exists()).toBe(false);
  });

  it('lists only the channel types the account has, live when one is on', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), {
      storeInboxes: [
        { id: 1, channel_type: 'Channel::WebWidget' },
        { id: 2, channel_type: 'Channel::Email' },
      ],
      agentInboxes: [{ inbox_id: 2, mode: 'auto' }],
    });
    const nav = wrapper.findComponent({ name: 'AgentNav' });
    expect(nav.props('channelGroups')).toEqual(['chat', 'email']);
    expect(nav.props('channelStatus')).toEqual({ chat: 'off', email: 'live' });
  });

  it('calls a channel draft when its inbox only writes drafts', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), {
      storeInboxes: [{ id: 1, channel_type: 'Channel::WebWidget' }],
      agentInboxes: [{ inbox_id: 1, mode: 'draft' }],
    });
    const nav = wrapper.findComponent({ name: 'AgentNav' });
    expect(nav.props('channelStatus')).toEqual({ chat: 'draft' });
  });
});

describe('AgentLayout on a phone', () => {
  it('leaves room under the page for the fixed menu button', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    const classes = wrapper.find('main').classes();
    expect(classes).toContain('pb-24');
    expect(classes).toContain('md:pb-10');
  });
});

// A page with a button that asks the layout for the Preview, as the page header does.
const pageWithPreviewButton = {
  template: '<button type="button" data-preview @click="openPreview()" />',
  setup() {
    const { openPreview } = inject('aiAgent');
    return { openPreview };
  },
};

describe('AgentLayout Preview on a wide screen', () => {
  const previewButton = wrapper => wrapper.find('[data-preview]');
  // v-show hides the panel with an inline style; the test page isn't attached, so isVisible can't tell.
  const isShown = aside =>
    !(aside.attributes('style') || '').includes('display: none');
  const dockedPanel = wrapper =>
    wrapper
      .findAll('aside')
      .find(aside => aside.find('preview-panel-stub').exists());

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
    const wrapper = await mountLayout(pageWithPreviewButton);
    expect(isShown(dockedPanel(wrapper))).toBe(false);
  });

  it('has no Try Magpie button in the sidebar any more', async () => {
    const wrapper = await mountLayout(pageWithPreviewButton);
    const labels = wrapper.findAll('aside button').map(button => button.text());
    expect(labels).not.toContain('Try Magpie');
  });

  it('opens beside the page and closes again', async () => {
    const wrapper = await mountLayout(pageWithPreviewButton);
    await previewButton(wrapper).trigger('click');
    await flushPromises();
    expect(isShown(dockedPanel(wrapper))).toBe(true);

    wrapper.findComponent({ name: 'PreviewPanel' }).vm.$emit('close');
    await flushPromises();
    expect(isShown(dockedPanel(wrapper))).toBe(false);
  });

  it('stays open on the next visit once opened', async () => {
    const first = await mountLayout(pageWithPreviewButton);
    await previewButton(first).trigger('click');
    await flushPromises();
    first.unmount();
    const wrapper = await mountLayout(pageWithPreviewButton);
    expect(isShown(dockedPanel(wrapper))).toBe(true);
    expect(localStorage.getItem('magpie-preview-open')).toBe('true');
  });

  it('keeps the choice made under the old Try Magpie name', async () => {
    localStorage.setItem('magpie-try-open', 'true');
    const wrapper = await mountLayout(pageWithPreviewButton);
    expect(isShown(dockedPanel(wrapper))).toBe(true);
  });
});

describe('AgentLayout Agent page', () => {
  beforeEach(() => localStorage.clear());

  it('shows the Agent link as unpublished when basics is unpublished', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true), {
      unpublished: ['basics'],
    });
    const nav = wrapper.findComponent(AgentNav);
    expect(nav.props('unpublishedSections')).toEqual(['agent']);
    const link = nav
      .findAllComponents({ name: 'RouterLink' })
      .find(l => l.props('to').name === 'ai_agent_agent');
    expect(link.attributes('aria-label')).toContain('Not published');
    expect(link.find('span.size-2.rounded-full').exists()).toBe(true);
  });
});

describe('AgentLayout publishing', () => {
  it('names the unpublished sections in the bar', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    expect(wrapper.findComponent(PublishBar).text()).toContain(
      "Changes in Policies aren't live yet."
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

describe('AgentLayout for the review page', () => {
  const pageWithPublishButton = {
    template:
      '<button type="button" data-publish @click="openPublish()">{{ unpublished.join() }}</button>',
    setup() {
      const { openPublish, unpublished } = inject('aiAgent');
      return { openPublish, unpublished };
    },
  };

  it('openPublish opens the publish dialog', async () => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    const wrapper = await mountLayout(pageWithPublishButton);
    expect(wrapper.find('[data-publish]').text()).toBe('guidance');
    await wrapper.find('[data-publish]').trigger('click');
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(aiAgentAPI.publishTrain).not.toHaveBeenCalled();
  });
});

describe('AI Agent routes', () => {
  it('opens Get started on the empty path and Overview under /overview', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/app/accounts/1/ai-agent');
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
    await router.push('/app/accounts/1/ai-agent/overview');
    expect(router.currentRoute.value.name).toBe('ai_agent_overview');
  });

  it('sends the old channels page to Get started when there are no inboxes', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/app/accounts/1/ai-agent/channels');
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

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

  describe('Ask AI', () => {
    const page = {
      template: '<div />',
      setup() {
        const { openAskAi } = inject('aiAgent');
        page.openAskAi = openAskAi;
      },
    };

    it('opens from the command bar with the typed words, and from a page', async () => {
      const wrapper = await mountLayout(page);
      expect(wrapper.findComponent(AskAiDialog).exists()).toBe(false);
      emitter.emit(BUS_EVENTS.OPEN_ASK_AI, { request: 'Be warmer' });
      await flushPromises();
      const dialog = () => wrapper.findComponent(AskAiDialog);
      expect(dialog().props('request')).toBe('Be warmer');
      await dialog().vm.$emit('close');
      expect(dialog().exists()).toBe(false);
      page.openAskAi({ turn: { id: 9 } });
      await flushPromises();
      expect(dialog().props('turn')).toEqual({ id: 9 });
      expect(dialog().props('request')).toBe('');
      wrapper.unmount();
    });

    it('says to connect Magpie first when there is no agent yet', async () => {
      const wrapper = await mountLayout(page, { connected: false });
      emitter.emit(BUS_EVENTS.OPEN_ASK_AI, {});
      await flushPromises();
      expect(wrapper.findComponent(AskAiDialog).exists()).toBe(false);
      expect(useAlert).toHaveBeenCalledWith(
        'Connect Magpie first, then it can set up your agent from your content.'
      );
      wrapper.unmount();
    });
  });

  it('starts each page at the top, wherever the last one was scrolled to', async () => {
    const wrapper = await mountLayout(pageWhoseSave(true));
    const main = wrapper.find('main').element;
    main.scrollTop = 400;

    await wrapper.vm.$router.push({ name: 'ai_agent_sessions' });
    await flushPromises();

    expect(main.scrollTop).toBe(0);
  });
});
