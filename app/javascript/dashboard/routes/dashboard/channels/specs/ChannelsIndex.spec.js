import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ChannelsIndex from '../pages/ChannelsIndex.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { show: vi.fn(), setup: vi.fn(), updateInbox: vi.fn() },
}));

const SITE = {
  id: 7,
  name: 'shop.com',
  channel_type: 'Channel::WebWidget',
  website_url: 'https://shop.com',
};
const MAIL = {
  id: 9,
  name: 'Support email',
  channel_type: 'Channel::Email',
  email: 'support@shop.com',
};

const page = { template: '<div />' };
let wrapper;
const open = async (inboxes, features = {}) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/:accountId/channels',
        name: 'channels_index',
        component: ChannelsIndex,
      },
      {
        path: '/:accountId/add/:kind/:step?',
        name: 'channels_add',
        component: page,
      },
      {
        path: '/:accountId/inboxes/:inboxId',
        name: 'settings_inbox_show',
        component: page,
      },
      {
        path: '/:accountId/new/:sub_page',
        name: 'settings_inboxes_page_channel',
        component: page,
      },
    ],
  });
  await router.push('/1/channels');
  const store = createStore({
    modules: {
      inboxes: {
        namespaced: true,
        getters: { getInboxes: () => inboxes },
        actions: { get: vi.fn() },
      },
      accounts: {
        namespaced: true,
        getters: {
          getAccount: () => () => ({
            features: {
              channel_website: true,
              channel_email: true,
              ...features,
            },
          }),
        },
      },
      globalConfig: {
        namespaced: true,
        getters: { isOnChatwootCloud: () => false },
      },
    },
  });
  wrapper = mount(ChannelsIndex, {
    global: { plugins: [router, store], stubs: { HairlineFigure: true } },
  });
  await flushPromises();
  return router;
};
const row = name =>
  wrapper
    .findAll('[data-test="channel"]')
    .find(item => item.text().includes(name));
const tile = name =>
  wrapper.findAll('button').find(item => item.text().startsWith(name));
const click = async item => {
  await item.trigger('click');
  await flushPromises();
};

describe('ChannelsIndex', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.chatwootConfig = {};
    aiAgentAPI.show.mockResolvedValue({
      data: {
        available: true,
        connected: true,
        inboxes: [{ inbox_id: 7, mode: 'draft' }],
      },
    });
    aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [7] } });
  });
  afterEach(() => wrapper.unmount());

  it('shows each channel with its address, status and mode', async () => {
    await open([SITE, MAIL]);
    expect(row('shop.com').text()).toContain('Connected');
    expect(row('shop.com').text()).toContain('Draft');
    expect(row('Support email').text()).toContain('support@shop.com');
    expect(row('Support email').text()).toContain('Not finished');
  });

  it('opens an unfinished mailbox where the person left off', async () => {
    const router = await open([MAIL]);
    await click(
      row('Support email')
        .findAll('button')
        .find(item => item.text() === 'Finish setup')
    );
    expect(router.currentRoute.value).toMatchObject({
      name: 'channels_add',
      params: { kind: 'email', step: 'mailbox' },
      query: { inbox: '9' },
    });
  });

  it('starts the wizard for website chat and email', async () => {
    const router = await open([]);
    expect(wrapper.text()).toContain('No channels yet');
    await click(tile('Email'));
    expect(router.currentRoute.value).toMatchObject({
      name: 'channels_add',
      params: { kind: 'email' },
    });
  });

  it('opens the setup form for the others', async () => {
    const router = await open([]);
    await click(tile('Telegram'));
    expect(router.currentRoute.value).toMatchObject({
      name: 'settings_inboxes_page_channel',
      params: { sub_page: 'telegram' },
    });
  });

  it('names what this server cannot connect instead of showing dead tiles', async () => {
    await open([], { channel_facebook: true });
    expect(tile('Facebook')).toBeUndefined();
    expect(wrapper.text()).toContain('Facebook, Instagram, and TikTok');
  });

  it('shows Facebook once the server has its app', async () => {
    window.chatwootConfig = { fbAppId: '1' };
    await open([], { channel_facebook: true });
    expect(tile('Facebook')).toBeDefined();
  });

  it('changes how Magpie replies, and says when it cannot', async () => {
    await open([SITE]);
    aiAgentAPI.updateInbox.mockRejectedValueOnce({
      response: { data: { error: 'Run a test first.' } },
    });
    await click(row('shop.com').find('[aria-haspopup]'));
    await click(
      row('shop.com')
        .findAll('[role="option"]')
        .find(item => item.text().includes('Auto'))
    );
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(7, { mode: 'auto' });
    expect(row('shop.com').find('[role="alert"]').text()).toBe(
      'Run a test first.'
    );
    expect(row('shop.com').find('[aria-haspopup]').text()).toContain('Draft');
  });

  it('leaves Magpie out on a server with no agent', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: false } });
    aiAgentAPI.setup.mockRejectedValue(new Error('404'));
    await open([SITE]);
    expect(row('shop.com').find('[aria-haspopup]').exists()).toBe(false);
    expect(row('shop.com').text()).toContain('Connected');
  });
});
