import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import BuildMyAgent from '../components/BuildMyAgent.vue';
import GetStarted from '../pages/GetStarted.vue';
import { saveSetupProgress } from '../helpers/setupProgress';
import { changeSet } from './changes';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { setup: vi.fn(), changeSets: vi.fn() },
}));

const page = { template: '<div />' };
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: page },
    { path: '/overview', name: 'ai_agent_overview', component: page },
    { path: '/content', name: 'ai_agent_content', component: page },
    { path: '/agent', name: 'ai_agent_agent', component: page },
    { path: '/deploy/:channel', name: 'ai_agent_deploy', component: page },
    { path: '/review/:setId', name: 'ai_agent_review', component: page },
    { path: '/setup/:step?', name: 'ai_agent_setup', component: page },
    { path: '/inboxes', name: 'settings_inbox_list', component: page },
    { path: '/inboxes/new', name: 'settings_inbox_new', component: page },
  ],
});

const EMAIL_INBOX = { id: 2, channel_type: 'Channel::Email' };
const WEB_INBOX = { id: 1, channel_type: 'Channel::WebWidget' };

const reply = (done = [], widget = false) => ({
  data: {
    steps: Object.fromEntries(
      ['channel_on', 'content', 'tone', 'preview'].map(key => [
        key,
        done.includes(key),
      ])
    ),
    widget,
  },
});

const openPreview = vi.fn();

const mountPage = async (
  setupReply,
  inboxes = [WEB_INBOX],
  { connected = true, sets = [] } = {}
) => {
  if (sets instanceof Error) aiAgentAPI.changeSets.mockRejectedValue(sets);
  else aiAgentAPI.changeSets.mockResolvedValue({ data: { sets } });
  if (setupReply instanceof Error) {
    aiAgentAPI.setup.mockRejectedValue(setupReply);
  } else {
    aiAgentAPI.setup.mockResolvedValue(setupReply);
  }
  const store = createStore({
    modules: {
      inboxes: { namespaced: true, getters: { getInboxes: () => inboxes } },
    },
  });
  const wrapper = mount(GetStarted, {
    global: {
      plugins: [router, store],
      stubs: { BuildMyAgent: true, HairlineFigure: true },
      provide: { aiAgent: { openPreview, agent: ref({ connected }) } },
    },
  });
  await flushPromises();
  return wrapper;
};

const rows = wrapper => wrapper.findAll('[data-test="setup-steps"] > li');
const drafts = wrapper => wrapper.findAll('[data-test="drafts"] > li');

describe('GetStarted page', () => {
  beforeEach(async () => {
    openPreview.mockClear();
    aiAgentAPI.changeSets.mockClear();
    await router.push('/');
  });

  describe('the setup wizard card', () => {
    const card = wrapper => wrapper.find('[data-test="setup-wizard"]');
    beforeEach(() => localStorage.clear());

    it('invites a new team in and opens the wizard', async () => {
      const wrapper = await mountPage(reply());
      expect(card(wrapper).text()).toContain(
        'Set up your AI agent in six small steps'
      );
      await card(wrapper).find('button').trigger('click');
      await flushPromises();
      expect(router.currentRoute.value.name).toBe('ai_agent_setup');
    });

    it('offers to carry on after stopping halfway', async () => {
      saveSetupProgress(undefined, { step: 'try' });
      const wrapper = await mountPage(reply(['channel_on']));
      expect(card(wrapper).find('button').text()).toBe('Carry on with setup');
    });

    it('counts the chat as added once a visitor has loaded it', async () => {
      const { data } = reply(['channel_on', 'content', 'tone', 'preview']);
      const wrapper = await mountPage({ data: { ...data, widget_seen: [7] } });
      expect(card(wrapper).text()).toContain('Magpie is ready for customers');
    });

    it('steps back once everything is done', async () => {
      const wrapper = await mountPage(
        reply(['channel_on', 'content', 'tone', 'preview'], true)
      );
      expect(card(wrapper).text()).toContain('Magpie is ready for customers');
      expect(card(wrapper).text()).toContain('Change your answers any time');
      expect(card(wrapper).find('button').text()).toBe('Go through it again');
    });
  });

  it('shows five steps with done ones checked', async () => {
    const wrapper = await mountPage(reply(['channel_on', 'content']));
    expect(rows(wrapper)).toHaveLength(5);
    const checked = rows(wrapper).map(row =>
      row.find('.i-lucide-circle-check').exists()
    );
    expect(checked).toEqual([true, true, false, false, false]);
    expect(rows(wrapper)[2].find('.i-lucide-circle').exists()).toBe(true);
    expect(wrapper.text()).toContain('Turn Magpie on for a channel');
    expect(wrapper.text()).toContain('Install the chat widget');
  });

  it('gives every row its own step icon and every button an icon', async () => {
    const wrapper = await mountPage(reply(['content']));
    const stepIcons = [
      'i-lucide-power',
      'i-lucide-book-open',
      'i-lucide-palette',
      'i-lucide-eye',
      'i-lucide-code-xml',
    ];
    rows(wrapper).forEach((row, index) => {
      expect(
        row.find(`.size-9.rounded-full .${stepIcons[index]}`).exists()
      ).toBe(true);
      expect(row.find('button span[class*="i-lucide-"]').exists()).toBe(true);
    });
  });

  it("the first undone step's button is solid and the rest are faded", async () => {
    const wrapper = await mountPage(reply(['channel_on']));
    const buttons = rows(wrapper).map(row => row.find('button'));
    expect(buttons[0].text()).toBe('Open');
    expect(buttons[0].classes().join(' ')).not.toContain('bg-n-teal-9');
    expect(buttons[1].text()).toBe('Do it');
    expect(buttons[1].classes().join(' ')).toContain('bg-n-teal-9');
    [2, 3, 4].forEach(index => {
      expect(buttons[index].text()).toBe('Do it');
      expect(buttons[index].classes().join(' ')).not.toContain('bg-n-teal-9');
    });
  });

  it('Try Magpie calls openPreview', async () => {
    const wrapper = await mountPage(reply(['channel_on', 'content', 'tone']));
    await rows(wrapper)[3].find('button').trigger('click');
    expect(openPreview).toHaveBeenCalled();
  });

  it('sends each step to its page', async () => {
    const wrapper = await mountPage(reply(), [EMAIL_INBOX, WEB_INBOX]);
    const goFrom = async index => {
      await router.push('/');
      await rows(wrapper)[index].find('button').trigger('click');
      await flushPromises();
      return router.currentRoute.value;
    };
    let route = await goFrom(0);
    expect(route.name).toBe('ai_agent_deploy');
    expect(route.params.channel).toBe('chat');
    expect((await goFrom(1)).name).toBe('ai_agent_content');
    expect((await goFrom(2)).name).toBe('ai_agent_agent');
    route = await goFrom(4);
    expect(route.name).toBe('ai_agent_deploy');
    expect(route.params.channel).toBe('chat');
  });

  it('with no inboxes, turning on a channel goes to the inbox list', async () => {
    const wrapper = await mountPage(reply(), []);
    await rows(wrapper)[0].find('button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('settings_inbox_list');
  });

  it('with no website inbox, installing the widget goes to add an inbox', async () => {
    const wrapper = await mountPage(reply(), [EMAIL_INBOX]);
    await router.push('/');
    await rows(wrapper)[4].find('button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('settings_inbox_new');
  });

  it('shows every step as not done when setup is unavailable', async () => {
    const wrapper = await mountPage(new Error('404'));
    expect(rows(wrapper)).toHaveLength(5);
    expect(wrapper.findAll('.i-lucide-circle-check')).toHaveLength(0);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('all done shows All set and the overview link', async () => {
    const wrapper = await mountPage(
      reply(['channel_on', 'content', 'tone', 'preview'], true)
    );
    expect(wrapper.text()).toContain('All set');
    expect(wrapper.find('.i-lucide-party-popper').exists()).toBe(true);
    const link = wrapper.find('a');
    expect(link.text()).toContain('See how Magpie is doing');
    expect(link.find('.i-lucide-chart-line').exists()).toBe(true);
    expect(link.attributes('href')).toBe('/overview');
  });

  it('hides All set while a step is undone', async () => {
    const wrapper = await mountPage(reply(['channel_on']));
    expect(wrapper.text()).not.toContain('All set');
  });

  it('shows the connect line before Magpie is connected', async () => {
    const wrapper = await mountPage(reply(), undefined, { connected: false });
    expect(wrapper.text()).toContain(
      'Connect Magpie first, then it can build your agent from your content.'
    );
    expect(wrapper.findComponent(BuildMyAgent).exists()).toBe(false);
    expect(aiAgentAPI.changeSets).not.toHaveBeenCalled();
  });

  it('hands a build that is still running to the card', async () => {
    const counts = { pending: 0, kept: 0, dropped: 0 };
    const running = changeSet({ id: 9, status: 'working', counts });
    const wrapper = await mountPage(reply(), undefined, {
      sets: [
        changeSet({ id: 10, status: 'working', origin: 'ask', counts }),
        running,
      ],
    });
    expect(wrapper.findComponent(BuildMyAgent).props('running')).toEqual(
      running
    );
    expect(drafts(wrapper)).toHaveLength(0);
  });

  it('lists change sets with pending drafts', async () => {
    const wrapper = await mountPage(reply(), undefined, {
      sets: [
        changeSet({
          id: 4,
          origin: 'ask',
          request: 'Shorten refunds',
          counts: { pending: 1, kept: 2, dropped: 0 },
        }),
        changeSet({ id: 5, counts: { pending: 12, kept: 0, dropped: 0 } }),
        changeSet({ id: 6, counts: { pending: 0, kept: 3, dropped: 0 } }),
      ],
    });
    expect(wrapper.text()).toContain('Drafts to review');
    const [ask, build] = drafts(wrapper);
    expect(drafts(wrapper)).toHaveLength(2);
    expect(ask.text()).toContain('Ask AI');
    expect(ask.text()).toContain('Shorten refunds');
    expect(ask.text()).toContain('1 draft');
    expect(build.text()).toContain('Build my agent');
    expect(build.text()).toContain('12 drafts');
    expect(ask.find('a').attributes('href')).toBe('/review/4');
  });

  it('leaves the drafts out when they cannot be read', async () => {
    const wrapper = await mountPage(reply(), undefined, {
      sets: new Error('offline'),
    });
    expect(wrapper.text()).not.toContain('Drafts to review');
    expect(wrapper.findComponent(BuildMyAgent).exists()).toBe(true);
    expect(rows(wrapper)).toHaveLength(5);
  });
});
