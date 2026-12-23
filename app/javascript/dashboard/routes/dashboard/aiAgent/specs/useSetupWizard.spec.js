import { defineComponent } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import aiAgentAPI from 'dashboard/api/aiAgent';
import InboxMembersAPI from 'dashboard/api/inboxMembers';
import { useSetupWizard } from '../composables/useSetupWizard';
import { saveSetupProgress } from '../helpers/setupProgress';

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    sources: vi.fn(),
    setup: vi.fn(),
    train: vi.fn(),
    trainSection: vi.fn(),
    publishTrain: vi.fn(),
    updateInbox: vi.fn(),
    addWebsite: vi.fn(),
    readSource: vi.fn(),
  },
}));
vi.mock('dashboard/api/inboxMembers', () => ({ default: { update: vi.fn() } }));

const SHOP = {
  id: 7,
  name: 'shop.com',
  channel_type: 'Channel::WebWidget',
  website_url: 'https://www.shop.com',
};
const NEW_INBOX = { ...SHOP, id: 9, website_url: 'https://new.com' };

const setUp = async ({
  inboxes = [],
  agent = { available: true, connected: true, inboxes: [] },
  sources = [],
  accountWebsite = '',
} = {}) => {
  aiAgentAPI.show.mockResolvedValue({ data: agent });
  aiAgentAPI.sources.mockResolvedValue({ data: { sources, portals: [] } });
  const create = vi.fn(async ({ state }) => {
    state.records.push(NEW_INBOX);
    return NEW_INBOX;
  });
  const store = createStore({
    modules: {
      inboxes: {
        namespaced: true,
        state: () => ({ records: [...inboxes] }),
        getters: { getInboxes: state => state.records },
        actions: { get: vi.fn(), createWebsiteChannel: create },
      },
      accounts: {
        namespaced: true,
        getters: {
          getAccount: () => () => ({
            custom_attributes: { website: accountWebsite },
          }),
        },
      },
    },
    getters: { getCurrentUserID: () => 3 },
  });
  let wizard;
  mount(
    defineComponent({
      setup() {
        wizard = useSetupWizard(1);
        return () => null;
      },
    }),
    { global: { plugins: [store] } }
  );
  await wizard.load();
  return { wizard, create };
};

describe('useSetupWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    aiAgentAPI.updateInbox.mockResolvedValue({ data: {} });
    aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [] } });
    aiAgentAPI.trainSection.mockRejectedValue(new Error('404'));
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    aiAgentAPI.publishTrain.mockResolvedValue({ data: {} });
    aiAgentAPI.train.mockResolvedValue({ data: { unpublished: [] } });
    InboxMembersAPI.update.mockResolvedValue({ data: {} });
  });

  describe('load', () => {
    it('says when this server has no agent', async () => {
      const { wizard } = await setUp({ agent: { available: false } });
      expect(wizard.isAvailable.value).toBe(false);
    });

    it('starts at the website for a new account, with the sign-up address filled in', async () => {
      const { wizard } = await setUp({ accountWebsite: 'new.com' });
      expect(wizard.firstStep()).toBe('website');
      expect(wizard.website.value).toBe('new.com');
    });

    it('skips the website when sign-up already added it', async () => {
      const { wizard } = await setUp({
        inboxes: [SHOP],
        sources: [{ id: 1, kind: 'website', name: 'https://shop.com/' }],
      });
      expect(wizard.firstStep()).toBe('learn');
      expect(wizard.inbox.value.id).toBe(7);
    });

    it('comes back to the saved step', async () => {
      saveSetupProgress(1, { step: 'try', inboxId: 7 });
      const { wizard } = await setUp({ inboxes: [SHOP] });
      expect(wizard.firstStep()).toBe('try');
    });

    it('starts again when the saved inbox is gone', async () => {
      saveSetupProgress(1, { step: 'try', inboxId: 99 });
      const { wizard } = await setUp();
      expect(wizard.firstStep()).toBe('website');
    });

    it('still opens when the content list cannot be read', async () => {
      aiAgentAPI.sources.mockRejectedValue(new Error('409'));
      const { wizard } = await setUp({
        agent: { available: true, connected: false },
      });
      aiAgentAPI.sources.mockRejectedValue(new Error('409'));
      expect(wizard.firstStep()).toBe('website');
      expect(wizard.isAvailable.value).toBe(true);
    });
  });

  describe('canOpen', () => {
    it('opens later steps only once there is a website inbox', async () => {
      const { wizard } = await setUp();
      expect(wizard.canOpen('website')).toBe(true);
      expect(wizard.canOpen('voice')).toBe(false);
      expect(wizard.canOpen('nonsense')).toBe(false);
    });

    it('opens the last screen only once Magpie is on', async () => {
      const off = await setUp({ inboxes: [SHOP] });
      expect(off.wizard.canOpen('done')).toBe(false);
      const on = await setUp({
        inboxes: [SHOP],
        agent: {
          available: true,
          connected: true,
          inboxes: [{ inbox_id: 7, mode: 'draft' }],
        },
      });
      expect(on.wizard.canOpen('done')).toBe(true);
    });
  });

  describe('saveWebsite', () => {
    it('reuses the inbox for the same site, however the address is typed', async () => {
      const { wizard, create } = await setUp({ inboxes: [SHOP] });
      expect(await wizard.saveWebsite('HTTPS://Shop.com/about?x=1')).toEqual({
        isSaved: true,
      });
      expect(create).not.toHaveBeenCalled();
      expect(wizard.inbox.value.id).toBe(7);
      expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith(
        'https://shop.com/about?x=1'
      );
    });

    it('makes an inbox for a new site and adds the person to it', async () => {
      const { wizard, create } = await setUp({ inboxes: [SHOP] });
      await wizard.saveWebsite('new.com');
      expect(create.mock.calls[0][1]).toMatchObject({
        name: 'new.com',
        channel: { type: 'web_widget', website_url: 'https://new.com' },
      });
      expect(InboxMembersAPI.update).toHaveBeenCalledWith({
        inboxId: 9,
        agentList: [3],
      });
      expect(wizard.inbox.value.id).toBe(9);
    });

    it('makes one inbox when Continue is pressed twice', async () => {
      const { wizard, create } = await setUp();
      await Promise.all([
        wizard.saveWebsite('new.com'),
        wizard.saveWebsite('new.com'),
      ]);
      expect(create).toHaveBeenCalledTimes(1);
      expect(aiAgentAPI.addWebsite).toHaveBeenCalledTimes(1);
    });

    it('connects a new account with Magpie still off', async () => {
      const { wizard } = await setUp({
        agent: { available: true, connected: false },
      });
      await wizard.saveWebsite('new.com');
      expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(9, { mode: 'off' });
    });

    it('leaves the modes alone once connected', async () => {
      const { wizard } = await setUp({ inboxes: [SHOP] });
      await wizard.saveWebsite('shop.com');
      expect(aiAgentAPI.updateInbox).not.toHaveBeenCalled();
    });

    it('does not add a site Magpie already reads', async () => {
      const { wizard } = await setUp({
        inboxes: [SHOP],
        sources: [{ id: 1, kind: 'website', name: 'https://shop.com/help' }],
      });
      await wizard.saveWebsite('shop.com');
      expect(aiAgentAPI.addWebsite).not.toHaveBeenCalled();
    });

    it('reads a site again when the last try failed', async () => {
      const { wizard } = await setUp({
        inboxes: [SHOP],
        sources: [
          {
            id: 4,
            kind: 'website',
            name: 'https://shop.com/',
            status: 'failed',
          },
        ],
      });
      expect(wizard.hasContent.value).toBe(false);
      expect(await wizard.saveWebsite('shop.com')).toEqual({ isSaved: true });
      expect(aiAgentAPI.readSource).toHaveBeenCalledWith(4);
      expect(aiAgentAPI.addWebsite).not.toHaveBeenCalled();
    });

    it('turns down an address that is not a website', async () => {
      const { wizard, create } = await setUp();
      expect(await wizard.saveWebsite('my shop')).toEqual({
        isSaved: false,
        error: '',
        isBadAddress: true,
      });
      expect(create).not.toHaveBeenCalled();
    });

    it('says why a site could not be read, and that setup can go on', async () => {
      const { wizard } = await setUp();
      aiAgentAPI.addWebsite.mockRejectedValue({
        response: { data: { error: "We can't open that page." } },
      });
      expect(await wizard.saveWebsite('new.com')).toEqual({
        isSaved: false,
        error: "We can't open that page.",
        canGoOn: true,
      });
    });

    it('cannot go on without an inbox', async () => {
      const { wizard, create } = await setUp();
      create.mockRejectedValue(new Error('Website url is taken'));
      expect(await wizard.saveWebsite('new.com')).toEqual({
        isSaved: false,
        error: 'Website url is taken',
        canGoOn: false,
      });
    });
  });

  describe('turnOn', () => {
    const start = () => setUp({ inboxes: [SHOP] });

    it('publishes the name and tone, then turns the inbox on', async () => {
      const { wizard } = await start();
      aiAgentAPI.train.mockResolvedValue({ data: { unpublished: ['basics'] } });
      expect(await wizard.turnOn('draft')).toEqual({ isPublished: true });
      expect(aiAgentAPI.publishTrain).toHaveBeenCalledTimes(1);
      expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(7, { mode: 'draft' });
      expect(aiAgentAPI.publishTrain.mock.invocationCallOrder[0]).toBeLessThan(
        aiAgentAPI.updateInbox.mock.invocationCallOrder[0]
      );
    });

    it("never publishes someone's other changes", async () => {
      const { wizard } = await start();
      aiAgentAPI.train.mockResolvedValue({
        data: { unpublished: ['basics', 'guidance'] },
      });
      expect(await wizard.turnOn('draft')).toEqual({ isPublished: false });
      expect(aiAgentAPI.publishTrain).not.toHaveBeenCalled();
      expect(aiAgentAPI.updateInbox).toHaveBeenCalled();
    });

    it('has nothing to publish when nothing changed', async () => {
      const { wizard } = await start();
      expect(await wizard.turnOn('draft')).toEqual({ isPublished: true });
      expect(aiAgentAPI.publishTrain).not.toHaveBeenCalled();
    });

    it('leaves the inbox off when publishing fails', async () => {
      const { wizard } = await start();
      aiAgentAPI.train.mockResolvedValue({ data: { unpublished: ['basics'] } });
      aiAgentAPI.publishTrain.mockRejectedValue(new Error('offline'));
      await expect(wizard.turnOn('draft')).rejects.toThrow('offline');
      expect(aiAgentAPI.updateInbox).not.toHaveBeenCalled();
    });
  });

  it('asks again only while something is being read', async () => {
    vi.useFakeTimers();
    const { wizard } = await setUp({
      inboxes: [SHOP],
      sources: [{ id: 1, kind: 'website', status: 'reading', pages: 0 }],
    });
    expect(wizard.isReading.value).toBe(true);
    aiAgentAPI.sources.mockResolvedValue({
      data: {
        sources: [{ id: 1, kind: 'website', status: 'ready', pages: 24 }],
        portals: [],
      },
    });
    const calls = aiAgentAPI.sources.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    await flushPromises();
    expect(wizard.pages.value).toBe(24);
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.sources.mock.calls).toHaveLength(calls + 1);
    vi.useRealTimers();
  });
});
