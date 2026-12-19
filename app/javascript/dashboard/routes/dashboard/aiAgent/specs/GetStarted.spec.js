import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import GetStarted from '../pages/GetStarted.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { setup: vi.fn() } }));

const page = { template: '<div />' };
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: page },
    { path: '/overview', name: 'ai_agent_overview', component: page },
    { path: '/content', name: 'ai_agent_content', component: page },
    { path: '/guidance', name: 'ai_agent_guidance', component: page },
    { path: '/deploy/:channel', name: 'ai_agent_deploy', component: page },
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

const mountPage = async (setupReply, inboxes = [WEB_INBOX]) => {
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
      provide: { aiAgent: { openPreview, agent: ref({ connected: true }) } },
    },
  });
  await flushPromises();
  return wrapper;
};

const rows = wrapper => wrapper.findAll('ul > li');

describe('GetStarted page', () => {
  beforeEach(async () => {
    openPreview.mockClear();
    await router.push('/');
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
    expect(wrapper.find('h2 .i-lucide-bird').exists()).toBe(true);
  });

  it("the first undone step's button is solid and the rest are faded", async () => {
    const wrapper = await mountPage(reply(['channel_on']));
    const buttons = rows(wrapper).map(row => row.find('button'));
    expect(buttons[0].text()).toBe('Open');
    expect(buttons[0].classes().join(' ')).not.toContain('bg-n-brand');
    expect(buttons[1].text()).toBe('Do it');
    expect(buttons[1].classes().join(' ')).toContain('bg-n-brand');
    [2, 3, 4].forEach(index => {
      expect(buttons[index].text()).toBe('Do it');
      expect(buttons[index].classes().join(' ')).not.toContain('bg-n-brand');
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
    expect((await goFrom(2)).name).toBe('ai_agent_guidance');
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
});
