import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import SetUpAgent from '../components/SetUpAgent.vue';
import { change, changeSet } from './changes';

withFullI18n();

const { alert, saveWebsite } = vi.hoisted(() => ({
  alert: vi.fn(),
  saveWebsite: vi.fn(),
}));
vi.mock('dashboard/composables', () => ({ useAlert: alert }));
vi.mock('../composables/useSetupWizard', () => ({
  useSetupWizard: () => ({ saveWebsite }),
}));
vi.mock('dashboard/api/voiceAgents', () => ({
  default: { overview: vi.fn(), createAgent: vi.fn() },
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    autoSetup: vi.fn(),
    startSetup: vi.fn(),
    aiUsage: vi.fn(),
    answers: vi.fn(),
    answerQuestion: vi.fn(),
    sources: vi.fn(),
    addWebsite: vi.fn(),
    askAi: vi.fn(),
    changeSet: vi.fn(),
    keepChangeSet: vi.fn(),
    undoChangeSet: vi.fn(),
    updateInbox: vi.fn(),
  },
}));

const profile = (over = {}) => ({
  name: 'Magpie',
  tone: 'warm',
  company: 'Acme sells bikes.',
  policies: ['Refunds', 'Shipping'],
  procedures: ['Late order'],
  saved_replies: 0,
  glossary: 3,
  escalation: 0,
  tests: 0,
  answers: { answered: 1, total: 2 },
  ...over,
});
const setup = (over = {}) => ({
  status: 'working',
  stage: 'reading',
  error: null,
  missed: [],
  set_id: null,
  ...over,
});
const setupIs = (state, agentProfile = profile()) =>
  aiAgentAPI.autoSetup.mockResolvedValue({
    data: { setup: state, answers: null, agent: agentProfile },
  });
const question = (over = {}) => ({
  id: 3,
  question: 'Do you ship to Canada?',
  topic: 'Shipping',
  kind: 'missing',
  ask: true,
  answer: '',
  asked: 4,
  options: [],
  wrong: false,
  chats: [],
  source: null,
  ...over,
});
const answersAre = (answers, status = 'ready') =>
  aiAgentAPI.answers.mockResolvedValue({
    data: { run: { status, error: null }, answers },
  });

const page = { template: '<div />' };
const names = ['agent', 'answers', 'guidance', 'procedures', 'glossary'];
const WEB = { id: 1, name: 'Acme site', channel_type: 'Channel::WebWidget' };
let router;
let wrapper;
let shared;
const mountScreen = async ({
  connected = true,
  inboxes = [WEB],
  modes = [],
} = {}) => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: page },
      ...names.map(name => ({
        path: `/${name}`,
        name: `ai_agent_${name}`,
        component: page,
      })),
      { path: '/deploy/:channel', name: 'ai_agent_deploy', component: page },
      { path: '/add/:kind', name: 'channels_add', component: page },
      {
        path: '/voice/:agentId',
        name: 'ai_agent_voice_agent',
        component: page,
      },
    ],
  });
  await router.push('/');
  shared = {
    agent: ref({ connected, inboxes: modes }),
    reload: vi.fn(async () => {
      shared.agent.value = { ...shared.agent.value, connected: true };
    }),
    reloadNeeds: vi.fn(),
    trainChanged: ref(0),
    unpublished: ref(['guidance']),
    publish: vi.fn(async () => {
      shared.unpublished.value = [];
      return true;
    }),
    openPreview: vi.fn(),
  };
  wrapper = mount(SetUpAgent, {
    global: {
      plugins: [
        router,
        createStore({
          modules: {
            inboxes: {
              namespaced: true,
              getters: { getInboxes: () => inboxes },
            },
          },
        }),
      ],
      stubs: {
        ImportDialog: true,
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
      provide: { aiAgent: shared },
    },
  });
  await flushPromises();
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const press = async label => {
  await button(label).trigger('click');
  await flushPromises();
};
const later = () => vi.advanceTimersByTimeAsync(5000);
const current = () =>
  wrapper.findAll('[aria-current="step"]').map(step => step.text());

describe('SetUpAgent', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    setupIs(null);
    answersAre([]);
    aiAgentAPI.sources.mockResolvedValue({
      data: { sources: [], portals: [] },
    });
    aiAgentAPI.aiUsage.mockResolvedValue({
      data: { builds_used: 1, builds_limit: 3 },
    });
    voiceAgentsAPI.overview.mockResolvedValue({
      data: { status: 'not_enabled', agents: [], numbers: [] },
    });
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it('starts from the address in the box, with the conversations choice', async () => {
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    aiAgentAPI.startSetup.mockResolvedValue({
      data: { setup: setup(), agent: profile() },
    });
    await mountScreen();
    expect(wrapper.text()).toContain('2 setups left this month');
    await wrapper.find('input').setValue('yourshop.com');
    await wrapper.find('[data-test="read-conversations"]').trigger('click');
    await press('Set up my agent');
    expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith('https://yourshop.com');
    expect(aiAgentAPI.startSetup).toHaveBeenCalledWith({
      includeConversations: true,
    });
    expect(current()).toEqual(['Reading your content']);
  });

  it('connects a new account from its website first', async () => {
    saveWebsite.mockResolvedValue({ isSaved: true });
    aiAgentAPI.startSetup.mockResolvedValue({
      data: { setup: setup(), agent: profile() },
    });
    await mountScreen({ connected: false });
    await wrapper.find('input').setValue('yourshop.com');
    await press('Set up my agent');
    expect(saveWebsite).toHaveBeenCalledWith('yourshop.com');
    expect(shared.reload).toHaveBeenCalled();
    expect(aiAgentAPI.startSetup).toHaveBeenCalledWith({
      includeConversations: false,
    });
  });

  it('shows why it could not start, and why one failed', async () => {
    aiAgentAPI.startSetup.mockRejectedValue({
      response: { data: { error: 'Add a website first.' } },
    });
    await mountScreen();
    await press('Set up my agent');
    expect(wrapper.find('[role="alert"]').text()).toBe('Add a website first.');
    wrapper.unmount();
    setupIs(setup({ status: 'failed', error: 'That website is down.' }));
    await mountScreen();
    expect(wrapper.find('[role="alert"]').text()).toBe('That website is down.');
    expect(button('Try again')).toBeDefined();
  });

  it('asks questions while it works, then shows the agent', async () => {
    setupIs(setup());
    await mountScreen();
    expect(current()).toEqual(['Reading your content']);
    setupIs(setup({ stage: 'learning' }));
    answersAre([], 'working');
    await later();
    expect(current()).toEqual(['Finding answers', 'Setting up your agent']);
    answersAre([question(), question({ id: 4, kind: 'found', ask: false })]);
    await later();
    await flushPromises();
    expect(current()).toEqual(['Setting up your agent']);
    expect(wrapper.find('[data-test="ask"]').text()).toContain(
      'Do you ship to Canada?'
    );
    setupIs(setup({ status: 'ready', stage: 'learning' }));
    await later();
    await flushPromises();
    expect(wrapper.emitted('ended')).toHaveLength(1);
    expect(shared.trainChanged.value).toBe(1);
    const summary = wrapper.find('[data-test="summary"]').text();
    expect(summary).toContain('Acme sells bikes.');
    expect(summary).toContain('Refunds, Shipping');
    expect(summary).toContain('1 of 2');
    expect(summary).toContain('Acme site · Draft');
    expect(summary).not.toContain('Saved replies');
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.autoSetup).toHaveBeenCalledTimes(4);
  });

  it('goes live: publishes, then turns the website on in Draft', async () => {
    setupIs(setup({ status: 'ready' }));
    aiAgentAPI.updateInbox.mockResolvedValue({});
    await mountScreen();
    shared.reload.mockImplementation(async () => {
      shared.agent.value = {
        connected: true,
        inboxes: [{ inbox_id: 1, mode: 'draft' }],
      };
    });
    await press('Go live');
    expect(shared.publish).toHaveBeenCalled();
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(1, { mode: 'draft' });
    expect(wrapper.find('[data-test="live"]').exists()).toBe(true);
    expect(button('Go live')).toBeUndefined();
  });

  it('leaves a channel alone when it is on, or when publishing failed', async () => {
    setupIs(setup({ status: 'ready' }));
    await mountScreen({ modes: [{ inbox_id: 1, mode: 'auto' }] });
    await press('Go live');
    expect(shared.publish).toHaveBeenCalled();
    expect(aiAgentAPI.updateInbox).not.toHaveBeenCalled();
    wrapper.unmount();
    await mountScreen();
    shared.publish.mockResolvedValue(false);
    await press('Go live');
    expect(aiAgentAPI.updateInbox).not.toHaveBeenCalled();
  });

  it('adds a channel first when there is none', async () => {
    setupIs(setup({ status: 'ready' }));
    await mountScreen({ inboxes: [] });
    await press('Go live');
    expect(router.currentRoute.value.name).toBe('channels_add');
    expect(shared.publish).not.toHaveBeenCalled();
  });

  it('makes a change in plain words, and takes it back', async () => {
    setupIs(setup({ status: 'ready' }));
    const set = changeSet({ id: 9, origin: 'ask' });
    aiAgentAPI.askAi.mockResolvedValue({
      data: { set: { ...set, status: 'working' } },
    });
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set, changes: [change()] },
    });
    aiAgentAPI.keepChangeSet.mockResolvedValue({
      data: { set, changes: [change({ status: 'kept' })], kept: 1, failed: [] },
    });
    aiAgentAPI.undoChangeSet.mockResolvedValue({ data: { set, changes: [] } });
    await mountScreen();
    await wrapper.find('textarea').setValue('Shorter replies');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.askAi).toHaveBeenCalledWith({
      request: 'Shorter replies',
    });
    await later();
    await flushPromises();
    expect(aiAgentAPI.keepChangeSet).toHaveBeenCalledWith(9);
    expect(wrapper.text()).toContain('1 change made');
    await press('Undo');
    expect(aiAgentAPI.undoChangeSet).toHaveBeenCalledWith(9);
    expect(wrapper.text()).not.toContain('1 change made');
    expect(aiAgentAPI.autoSetup).toHaveBeenCalledTimes(3);
  });

  it('starts a phone agent from what the chat agent knows', async () => {
    setupIs(setup({ status: 'ready' }));
    voiceAgentsAPI.overview.mockResolvedValue({
      data: { status: 'ready', agents: [], numbers: [] },
    });
    voiceAgentsAPI.createAgent.mockResolvedValue({
      data: { agent: { id: 5 } },
    });
    await mountScreen();
    await press('Create phone agent');
    expect(voiceAgentsAPI.createAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Magpie',
        job: 'support',
        fromChat: true,
      })
    );
    expect(router.currentRoute.value.fullPath).toBe('/voice/5');
  });

  it('can start over, and back out of it', async () => {
    setupIs(setup({ status: 'ready' }));
    await mountScreen();
    await press('New setup');
    expect(wrapper.find('[data-test="start"]').exists()).toBe(true);
    const cancel = wrapper
      .findAll('[data-test="start"] button')
      .filter(item => item.text() === 'Cancel')
      .at(-1);
    await cancel.trigger('click');
    expect(wrapper.find('[data-test="ready"]').exists()).toBe(true);
  });
});
