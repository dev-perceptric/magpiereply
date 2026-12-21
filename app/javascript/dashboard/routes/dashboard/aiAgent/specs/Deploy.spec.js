import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Deploy from '../pages/Deploy.vue';
import { menuSelect, pickOption, selectValue } from './menuSelect';

withFullI18n();

vi.mock('dashboard/composables/store');
vi.mock('dashboard/api/aiAgent', () => ({
  default: { updateInbox: vi.fn(), deploySummary: vi.fn() },
}));

const page = { template: '<div />' };
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/start', name: 'ai_agent_get_started', component: page },
    { path: '/deploy/:channel', name: 'ai_agent_deploy', component: Deploy },
    { path: '/content', name: 'ai_agent_content', component: page },
    { path: '/guidance', name: 'ai_agent_guidance', component: page },
    { path: '/procedures', name: 'ai_agent_procedures', component: page },
    { path: '/escalation', name: 'ai_agent_escalation', component: page },
    { path: '/inbox/:inboxId', name: 'settings_inbox_show', component: page },
  ],
});

// The real panel teleports to the body; this one renders in place once opened.
const SidePanelStub = {
  props: ['title'],
  data: () => ({ isOpen: false }),
  methods: {
    open() {
      this.isOpen = true;
    },
    close() {
      this.isOpen = false;
    },
  },
  template: '<div v-if="isOpen" data-test="panel"><slot /></div>',
};

const INBOXES = [
  {
    id: 1,
    name: 'Website chat',
    channel_type: 'Channel::WebWidget',
    web_widget_script: '<script>site</script>',
  },
  { id: 2, name: 'Support email', channel_type: 'Channel::Email' },
  {
    id: 3,
    name: 'Gmail inbox',
    channel_type: 'Channel::Email',
    provider: 'google',
  },
  { id: 4, name: 'Shop messenger', channel_type: 'Channel::FacebookPage' },
  { id: 5, name: 'Shop instagram', channel_type: 'Channel::Instagram' },
];

const SUMMARY = {
  content: { websites: 2, files: 0, snippets: 3, imports: 1, articles: 4 },
  guidance: 5,
  rules: 2,
  procedures: 1,
};

const mountPage = async ({
  channel = 'chat',
  agentInboxes = [{ inbox_id: 1, mode: 'draft', audience: 'everyone' }],
  summary = SUMMARY,
  // What the store holds at mount, and what the inbox request brings in.
  inboxes = INBOXES,
  arrivingInboxes = [],
} = {}) => {
  const storeInboxes = ref(inboxes);
  useMapGetter.mockReturnValue(storeInboxes);
  const dispatch = vi.fn(async () => {
    storeInboxes.value = arrivingInboxes;
  });
  useStore.mockReturnValue({ dispatch });
  aiAgentAPI.deploySummary.mockResolvedValue({ data: summary });
  const reload = vi.fn();
  await router.push({ name: 'ai_agent_deploy', params: { channel } });
  const wrapper = mount(Deploy, {
    global: {
      plugins: [router],
      stubs: { SidePanel: SidePanelStub },
      provide: {
        aiAgent: {
          agent: ref({ connected: true, inboxes: agentInboxes }),
          reload,
        },
      },
    },
  });
  await flushPromises();
  return { wrapper, reload, dispatch };
};

const stageRow = (wrapper, label) =>
  wrapper.findAll('section li').find(item => item.text().includes(label));
const row = (wrapper, name) =>
  wrapper
    .findAll('[data-test="panel"] li')
    .find(item => item.text().includes(name));
const pressed = item => item.find('button[aria-pressed="true"]').text();
const choose = (item, label) =>
  item
    .findAll('button')
    .find(button => button.text() === label)
    .trigger('click');
const openInboxes = wrapper =>
  stageRow(wrapper, 'Mode').find('button').trigger('click');

describe('Deploy page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the three stages with counts', async () => {
    const { wrapper } = await mountPage();
    expect(wrapper.find('h1').text()).toBe('Chat');
    expect(wrapper.findAll('section header h2').map(h => h.text())).toEqual([
      'When a customer writes',
      'Magpie answers',
      "When Magpie can't solve it",
    ]);
    expect(stageRow(wrapper, 'Who Magpie answers').text()).toContain(
      'Everyone'
    );
    expect(stageRow(wrapper, 'Inboxes').text()).toContain('Website chat');
    expect(stageRow(wrapper, 'Mode').text()).toContain('Draft');
    expect(stageRow(wrapper, 'Following guidance').text()).toContain(
      '5 policies'
    );
    expect(stageRow(wrapper, 'Procedures').text()).toContain('1 on');
    expect(stageRow(wrapper, 'Hands off').text()).toContain(
      '2 rules, then Magpie picks the team'
    );
  });

  it('leaves out zero content parts and warns when there is none', async () => {
    const { wrapper } = await mountPage();
    expect(stageRow(wrapper, 'Using content').text()).toContain(
      '2 websites, 3 snippets, 1 import, 4 help articles'
    );
    expect(stageRow(wrapper, 'Using content').text()).not.toContain('files');

    const empty = await mountPage({
      summary: {
        ...SUMMARY,
        content: {
          websites: 0,
          files: 0,
          snippets: 0,
          imports: 0,
          articles: 0,
        },
      },
    });
    expect(stageRow(empty.wrapper, 'Using content').text()).toContain(
      'Add content first'
    );
  });

  it('links the answer rows to their pages', async () => {
    const { wrapper } = await mountPage();
    const hrefs = ['Using content', 'Following guidance', 'Hands off'].map(
      label => stageRow(wrapper, label).find('a').attributes('href')
    );
    expect(hrefs).toEqual(['/content', '/guidance', '/escalation']);
  });

  it('Mode row opens the inbox list and changing a mode calls updateInbox', async () => {
    aiAgentAPI.updateInbox.mockResolvedValue({
      data: { inbox_id: 1, mode: 'auto' },
    });
    const { wrapper, reload } = await mountPage();
    expect(wrapper.find('[data-test="panel"]').exists()).toBe(false);
    await openInboxes(wrapper);
    expect(pressed(row(wrapper, 'Website chat'))).toBe('Draft');
    await choose(row(wrapper, 'Website chat'), 'Auto');
    await flushPromises();
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(1, { mode: 'auto' });
    expect(pressed(row(wrapper, 'Website chat'))).toBe('Auto');
    expect(reload).toHaveBeenCalled();
  });

  it('keeps the old mode when auto is refused', async () => {
    aiAgentAPI.updateInbox.mockRejectedValue({
      response: { status: 422, data: { error: 'Auto unlocks after a test.' } },
    });
    const { wrapper } = await mountPage();
    await openInboxes(wrapper);
    await choose(row(wrapper, 'Website chat'), 'Auto');
    await flushPromises();
    const website = row(wrapper, 'Website chat');
    expect(pressed(website)).toBe('Draft');
    expect(website.find('[role="alert"]').text()).toBe(
      'Auto unlocks after a test.'
    );
  });

  it('changing the audience calls updateInbox with only the audience', async () => {
    aiAgentAPI.updateInbox.mockResolvedValue({
      data: { inbox_id: 1, mode: 'draft', audience: 'signed_in' },
    });
    const { wrapper, reload } = await mountPage();
    await openInboxes(wrapper);
    await pickOption(menuSelect(row(wrapper, 'Website chat')), 'signed_in');
    await flushPromises();
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(1, {
      audience: 'signed_in',
    });
    expect(selectValue(menuSelect(row(wrapper, 'Website chat')))).toBe(
      'signed_in'
    );
    expect(stageRow(wrapper, 'Who Magpie answers').text()).toContain(
      'Signed-in customers'
    );
    expect(row(wrapper, 'Website chat').text()).toContain(
      'Only visitors who pass the identity check count as signed in.'
    );
    expect(reload).toHaveBeenCalled();
  });

  it('disables the audience while the mode is Off', async () => {
    const { wrapper } = await mountPage({
      channel: 'email',
      agentInboxes: [{ inbox_id: 3, mode: 'auto', audience: 'everyone' }],
    });
    await openInboxes(wrapper);
    expect(
      menuSelect(row(wrapper, 'Support email'))
        .find('button')
        .attributes('disabled')
    ).toBeDefined();
    expect(
      menuSelect(row(wrapper, 'Gmail inbox'))
        .find('button')
        .attributes('disabled')
    ).toBeUndefined();
  });

  it('shows Mixed and a depends-on-the-inbox audience when inboxes differ', async () => {
    const { wrapper } = await mountPage({
      channel: 'email',
      agentInboxes: [{ inbox_id: 3, mode: 'auto', audience: 'visitors' }],
    });
    expect(stageRow(wrapper, 'Mode').text()).toContain('Mixed');
    expect(stageRow(wrapper, 'Who Magpie answers').text()).toContain(
      'Depends on the inbox'
    );
  });

  it('unknown channel redirects to Get started', async () => {
    await mountPage({ channel: 'carrier-pigeon' });
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

  it('a channel type the account has no inboxes in redirects to Get started', async () => {
    await mountPage({ channel: 'whatsapp' });
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

  it('waits for the inbox list on a refresh instead of leaving for Get started', async () => {
    const { wrapper, dispatch } = await mountPage({
      inboxes: [],
      arrivingInboxes: INBOXES,
    });
    expect(dispatch).toHaveBeenCalledWith('inboxes/get');
    expect(router.currentRoute.value.name).toBe('ai_agent_deploy');
    expect(wrapper.find('h1').text()).toBe('Chat');
  });

  it('leaves for Get started once the list has loaded with no inboxes', async () => {
    const { dispatch } = await mountPage({ inboxes: [], arrivingInboxes: [] });
    expect(dispatch).toHaveBeenCalledWith('inboxes/get');
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

  it('does not fetch the inbox list again when it is already loaded', async () => {
    const { dispatch } = await mountPage();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('shows the widget code only on chat', async () => {
    const chat = await mountPage();
    expect(chat.wrapper.text()).toContain('Install on your site');
    const email = await mountPage({ channel: 'email' });
    expect(email.wrapper.text()).not.toContain('Install on your site');
  });

  it('status label is Draft only when inboxes are draft', async () => {
    const { wrapper } = await mountPage();
    expect(wrapper.find('header').text()).toContain('Draft only');
  });

  it('status label is Live when an inbox is auto and Off when none is on', async () => {
    const live = await mountPage({
      agentInboxes: [{ inbox_id: 1, mode: 'auto', audience: 'everyone' }],
    });
    expect(live.wrapper.find('header').text()).toContain('Live');
    const off = await mountPage({ agentInboxes: [] });
    expect(off.wrapper.find('header').text()).toContain('Off');
  });

  it('shows brand logos for social inboxes beside the title', async () => {
    const { wrapper } = await mountPage({ channel: 'social' });
    const header = wrapper.find('header');
    await openInboxes(wrapper);
    expect(header.find('.i-logos-messenger').exists()).toBe(true);
    expect(header.find('.i-logos-instagram-icon').exists()).toBe(true);
    await openInboxes(wrapper);
    expect(
      row(wrapper, 'Shop messenger').find('.i-logos-messenger').exists()
    ).toBe(true);
  });
});
