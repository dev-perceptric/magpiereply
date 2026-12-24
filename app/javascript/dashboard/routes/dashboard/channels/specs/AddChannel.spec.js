import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ConversationApi from 'dashboard/api/inbox/conversation';
import InboxMembersAPI from 'dashboard/api/inboxMembers';
import AddChannel from '../pages/AddChannel.vue';

withFullI18n();

vi.mock('shared/helpers/clipboard', () => ({ copyTextToClipboard: vi.fn() }));
vi.mock('dashboard/api/inboxMembers', () => ({ default: { update: vi.fn() } }));
vi.mock('dashboard/api/inbox/conversation', () => ({
  default: { get: vi.fn() },
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    setup: vi.fn(),
    summary: vi.fn(),
    updateInbox: vi.fn(),
  },
}));

const SITE = {
  id: 7,
  name: 'shop.com',
  channel_type: 'Channel::WebWidget',
  website_url: 'https://shop.com',
  web_widget_script: '<script>chat</script>',
};
const MAIL = {
  id: 9,
  name: 'Support email',
  channel_type: 'Channel::Email',
  email: 'support@shop.com',
};
const WORKING = { imap_enabled: true, smtp_enabled: true };

let inboxes;
let agent;
let actions;
let wrapper;

const page = { template: '<div />' };
const open = async path => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:accountId/channels', name: 'channels_index', component: page },
      {
        path: '/:accountId/inbox/:inbox_id',
        name: 'inbox_dashboard',
        component: page,
      },
      {
        path: '/:accountId/inbox/:inbox_id/conversations/:conversation_id',
        name: 'conversation_through_inbox',
        component: page,
      },
      {
        path: '/:accountId/add/:kind/:step?',
        name: 'channels_add',
        component: AddChannel,
      },
    ],
  });
  await router.push(path);
  const save = async ({ state }, { id, channel }) =>
    Object.assign(
      state.records.find(item => item.id === id),
      channel
    );
  actions = {
    get: vi.fn(),
    createWebsiteChannel: vi.fn(async ({ state }) => {
      state.records.push({ ...SITE });
      return SITE;
    }),
    createChannel: vi.fn(async ({ state }) => {
      state.records.push({ ...MAIL });
      return MAIL;
    }),
    updateInboxIMAP: vi.fn(save),
    updateInboxSMTP: vi.fn(save),
  };
  const store = createStore({
    modules: {
      inboxes: {
        namespaced: true,
        state: () => ({ records: inboxes.map(item => ({ ...item })) }),
        getters: { getInboxes: state => state.records },
        actions,
      },
      accounts: {
        namespaced: true,
        getters: { getAccount: () => () => ({ name: 'Fern & Co' }) },
      },
    },
    getters: { getCurrentUserID: () => 3 },
  });
  wrapper = mount(AddChannel, {
    attachTo: document.body,
    global: { plugins: [router, store], stubs: { HairlineFigure: true } },
  });
  await flushPromises();
  return router;
};

const button = text =>
  wrapper.findAll('button').find(item => item.text().includes(text));
const press = async text => {
  await button(text).trigger('click');
  await flushPromises();
};
const fill = (name, value) =>
  wrapper.find(`input[name="${name}"]`).setValue(value);
const heading = () => wrapper.find('h1').text();
const step = router => router.currentRoute.value.params.step;

describe('AddChannel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inboxes = [];
    agent = { available: true, connected: true, inboxes: [] };
    window.chatwootConfig = {};
    aiAgentAPI.show.mockImplementation(async () => ({ data: agent }));
    aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [] } });
    aiAgentAPI.summary.mockResolvedValue({
      data: { auto: { allowed: false, reason: 'Run the tests first.' } },
    });
    aiAgentAPI.updateInbox.mockResolvedValue({ data: {} });
    InboxMembersAPI.update.mockResolvedValue({ data: {} });
    ConversationApi.get.mockResolvedValue({ data: { data: { payload: [] } } });
  });
  afterEach(() => wrapper.unmount());

  describe('email', () => {
    const toMailbox = async () => {
      const router = await open('/1/add/email');
      await fill('email', 'Support@shop.com');
      await press('Continue');
      return router;
    };

    it('asks again for something that is not an email address', async () => {
      const router = await open('/1/add/email');
      await fill('email', 'shop.com');
      await press('Continue');
      expect(step(router)).toBe('address');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        "doesn't look like an email address"
      );
    });

    it('connects a Google mailbox with an app password', async () => {
      const router = await toMailbox();
      expect(actions.createChannel).not.toHaveBeenCalled();
      await press('Google');
      await fill('password', 'abcd efgh ijkl mnop');
      await press('Connect');

      expect(actions.createChannel.mock.calls[0][1]).toEqual({
        name: 'Support email',
        business_name: 'Fern & Co',
        channel: { type: 'email', email: 'support@shop.com' },
      });
      expect(InboxMembersAPI.update).toHaveBeenCalledWith({
        inboxId: 9,
        agentList: [3],
      });
      expect(actions.updateInboxIMAP.mock.calls[0][1]).toEqual({
        id: 9,
        channel: {
          email: 'support@shop.com',
          imap_enabled: true,
          imap_address: 'imap.gmail.com',
          imap_port: 993,
          imap_login: 'support@shop.com',
          imap_password: 'abcdefghijklmnop',
          imap_enable_ssl: true,
          imap_authentication: 'plain',
        },
      });
      expect(actions.updateInboxSMTP.mock.calls[0][1]).toEqual({
        id: 9,
        channel: {
          smtp_enabled: true,
          smtp_address: 'smtp.gmail.com',
          smtp_port: 587,
          smtp_login: 'support@shop.com',
          smtp_password: 'abcdefghijklmnop',
          smtp_domain: 'shop.com',
          smtp_enable_ssl_tls: false,
          smtp_enable_starttls_auto: true,
          smtp_openssl_verify_mode: 'peer',
          smtp_authentication: 'login',
        },
      });
      expect(step(router)).toBe('replies');
      expect(router.currentRoute.value.query.inbox).toBe('9');
    });

    it('keeps the spaces in other passwords and uses full encryption on port 465', async () => {
      await toMailbox();
      await press('Hostinger');
      await fill('password', 'my pass');
      await press('Connect');
      expect(
        actions.updateInboxIMAP.mock.calls[0][1].channel.imap_password
      ).toBe('my pass');
      expect(actions.updateInboxSMTP.mock.calls[0][1].channel).toMatchObject({
        smtp_port: 465,
        smtp_enable_ssl_tls: true,
        smtp_enable_starttls_auto: false,
      });
    });

    it('says when receiving fails, and tries the same inbox again', async () => {
      const router = await toMailbox();
      await press('Google');
      await fill('password', 'wrong');
      actions.updateInboxIMAP.mockRejectedValueOnce(
        new Error('Please check the IMAP credentials and try again.')
      );
      await press('Connect');
      expect(step(router)).toBe('mailbox');
      expect(actions.updateInboxSMTP).not.toHaveBeenCalled();
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'Please check the IMAP credentials'
      );

      await fill('password', 'right');
      await press('Connect');
      expect(actions.createChannel).toHaveBeenCalledTimes(1);
      expect(step(router)).toBe('replies');
    });

    it('lets people go on when only sending fails', async () => {
      const router = await toMailbox();
      await press('Google');
      await fill('password', 'right');
      actions.updateInboxSMTP.mockRejectedValueOnce(new Error('Blocked'));
      await press('Connect');
      expect(step(router)).toBe('mailbox');
      await press('Go on without sending');
      expect(step(router)).toBe('replies');
    });

    it('says when the address belongs to another inbox', async () => {
      await toMailbox();
      await press('Google');
      await fill('password', 'right');
      actions.createChannel.mockRejectedValueOnce(
        new Error('Email has already been taken')
      );
      await press('Connect');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'already connected'
      );
    });

    it('asks for the servers when the provider is not on the list', async () => {
      await toMailbox();
      await press('Something else');
      await fill('password', 'right');
      expect(button('Connect').attributes('disabled')).toBeDefined();
      await fill('imap-host', 'mail.shop.com');
      await fill('smtp-host', 'mail.shop.com');
      await press('Connect');
      expect(actions.updateInboxIMAP.mock.calls[0][1].channel).toMatchObject({
        imap_address: 'mail.shop.com',
        imap_port: 993,
      });
    });

    it('explains why Outlook is closed on a server with no Microsoft app', async () => {
      await toMailbox();
      await press('Outlook');
      const outlook = button('Outlook');
      expect(outlook.attributes('aria-checked')).toBe('false');
      expect(outlook.text()).toContain("doesn't accept passwords");
    });

    it('carries on with an unfinished inbox', async () => {
      inboxes = [MAIL];
      const router = await open('/1/add/email/mailbox?inbox=9');
      expect(step(router)).toBe('mailbox');
      await press('Google');
      await fill('password', 'right');
      await press('Connect');
      expect(actions.createChannel).not.toHaveBeenCalled();
      expect(actions.updateInboxIMAP.mock.calls[0][1].id).toBe(9);
    });

    it('starts over when a link skips ahead', async () => {
      expect(step(await open('/1/add/email/replies'))).toBe('address');
    });
  });

  describe('website', () => {
    it('makes the inbox and moves on to the code', async () => {
      const router = await open('/1/add/website');
      await fill('website', 'www.shop.com');
      await press('Continue');
      expect(actions.createWebsiteChannel).toHaveBeenCalledTimes(1);
      expect(step(router)).toBe('install');
      expect(wrapper.text()).toContain('<script>chat</script>');
    });

    it('uses the inbox a site already has', async () => {
      inboxes = [SITE];
      await open('/1/add/website');
      await fill('website', 'shop.com');
      await press('Continue');
      expect(actions.createWebsiteChannel).not.toHaveBeenCalled();
    });

    it('connects a new account to the agent with Magpie off', async () => {
      agent = { available: true, connected: false, inboxes: [] };
      await open('/1/add/website');
      await fill('website', 'shop.com');
      await press('Continue');
      expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(7, { mode: 'off' });
    });

    it('leaves the replies out on a server with no agent', async () => {
      agent = { available: false };
      const router = await open('/1/add/website');
      await fill('website', 'shop.com');
      await press('Continue');
      await press('Skip for now');
      expect(step(router)).toBe('done');
    });
  });

  describe('replies and the last screen', () => {
    beforeEach(() => {
      inboxes = [{ ...MAIL, ...WORKING }];
    });

    it('saves how Magpie replies in this inbox', async () => {
      const router = await open('/1/add/email/replies?inbox=9');
      await press('Turn Magpie on');
      expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(9, { mode: 'draft' });
      expect(step(router)).toBe('done');
    });

    it('can leave Magpie off', async () => {
      const router = await open('/1/add/email/replies?inbox=9');
      await press('Off');
      await press('Keep Magpie off');
      expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(9, { mode: 'off' });
      expect(step(router)).toBe('done');
    });

    it('waits for the first message, then links to it', async () => {
      const router = await open('/1/add/email/done?inbox=9');
      expect(heading()).toContain('support@shop.com is connected');
      expect(wrapper.find('[role="status"]').text()).toContain('Waiting');
      expect(ConversationApi.get).toHaveBeenCalledWith(
        expect.objectContaining({ inboxId: 9, status: 'all' })
      );
      wrapper.unmount();

      ConversationApi.get.mockResolvedValue({
        data: { data: { payload: [{ id: 42 }] } },
      });
      const again = await open('/1/add/email/done?inbox=9');
      expect(wrapper.find('[role="status"]').text()).toContain('first message');
      await press('Open the message');
      expect(again.currentRoute.value.params.conversation_id).toBe('42');
      expect(router).toBeTruthy();
    });
  });
});
