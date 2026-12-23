import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createStore } from 'vuex';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import InboxMembersAPI from 'dashboard/api/inboxMembers';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import SetupWizard from '../pages/SetupWizard.vue';
import { readSetupProgress } from '../helpers/setupProgress';

withFullI18n();

vi.mock('shared/helpers/clipboard', () => ({ copyTextToClipboard: vi.fn() }));
vi.mock('dashboard/api/inboxMembers', () => ({
  default: { update: vi.fn() },
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    show: vi.fn(),
    sources: vi.fn(),
    setup: vi.fn(),
    summary: vi.fn(),
    train: vi.fn(),
    trainSection: vi.fn(),
    updateTrainSection: vi.fn(),
    publishTrain: vi.fn(),
    updateInbox: vi.fn(),
    addWebsite: vi.fn(),
    addFile: vi.fn(),
    addSnippet: vi.fn(),
    preview: vi.fn(),
  },
}));

const INBOX = {
  id: 7,
  name: 'shop.com',
  channel_type: 'Channel::WebWidget',
  website_url: 'https://shop.com',
  web_widget_script: '<script>chat</script>',
};
const WEBSITE = {
  id: 1,
  kind: 'website',
  name: 'https://shop.com/',
  status: 'ready',
  pages: 24,
};
const BASICS = { name: 'Magpie', tone: 'neutral', length: 'standard' };

let inboxes;
let modes;
const section = value => ({
  data: {
    draft: { value, updated_at: 't1' },
    live: { value: BASICS },
    unpublished: false,
  },
});

const page = { template: '<div />' };
const open = async path => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/:accountId/start',
        name: 'ai_agent_get_started',
        component: page,
      },
      {
        path: '/:accountId/inboxes/new',
        name: 'settings_inbox_new',
        component: page,
      },
      {
        path: '/:accountId/setup/:step?',
        name: 'ai_agent_setup',
        component: SetupWizard,
      },
    ],
  });
  await router.push(path);
  const store = createStore({
    modules: {
      inboxes: {
        namespaced: true,
        state: () => ({ records: [...inboxes] }),
        getters: { getInboxes: state => state.records },
        actions: {
          get: vi.fn(),
          createWebsiteChannel: async ({ state }) => {
            state.records.push(INBOX);
            return INBOX;
          },
        },
      },
      accounts: { namespaced: true, getters: { getAccount: () => () => ({}) } },
    },
    getters: { getCurrentUserID: () => 3 },
  });
  const wrapper = mount(SetupWizard, {
    attachTo: document.body,
    global: {
      plugins: [router, store],
      stubs: {
        HairlineFigure: true,
        ImportDialog: {
          props: ['kind'],
          template: '<i :data-import="kind" />',
        },
        SnippetEditor: true,
      },
    },
  });
  await flushPromises();
  return { wrapper, router };
};

const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text().includes(text));
const press = async (wrapper, text) => {
  await button(wrapper, text).trigger('click');
  await flushPromises();
};
const heading = wrapper => wrapper.find('h1').text();
const step = router => router.currentRoute.value.params.step;

describe('SetupWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    inboxes = [INBOX];
    modes = [];
    InboxMembersAPI.update.mockResolvedValue({ data: {} });
    aiAgentAPI.show.mockImplementation(async () => ({
      data: { available: true, connected: true, inboxes: modes },
    }));
    aiAgentAPI.sources.mockResolvedValue({
      data: { sources: [WEBSITE], portals: [] },
    });
    aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [] } });
    aiAgentAPI.summary.mockResolvedValue({
      data: { auto: { allowed: false, reason: 'Auto unlocks after a test.' } },
    });
    aiAgentAPI.train.mockResolvedValue({ data: { unpublished: ['basics'] } });
    aiAgentAPI.trainSection.mockResolvedValue(section(BASICS));
    aiAgentAPI.updateTrainSection.mockImplementation(async (_, value) =>
      section(value)
    );
    aiAgentAPI.publishTrain.mockResolvedValue({ data: {} });
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    aiAgentAPI.updateInbox.mockImplementation(async (id, { mode }) => {
      modes = [{ inbox_id: id, mode }];
      return { data: {} };
    });
  });
  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('walks a new team from their website to Magpie being on', async () => {
    inboxes = [];
    aiAgentAPI.sources.mockResolvedValue({
      data: { sources: [], portals: [] },
    });
    const { wrapper, router } = await open('/1/setup');
    expect(heading(wrapper)).toBe("What's your website?");
    expect(wrapper.text()).toContain('Step 1 of 6');

    aiAgentAPI.addWebsite.mockImplementation(async () => {
      aiAgentAPI.sources.mockResolvedValue({
        data: { sources: [WEBSITE], portals: [] },
      });
    });
    await wrapper.find('input').setValue('shop.com');
    await press(wrapper, 'Continue');
    expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith('https://shop.com');

    expect(heading(wrapper)).toBe('What should Magpie learn from?');
    expect(wrapper.text()).toContain('24 pages');
    await press(wrapper, 'Continue');

    expect(heading(wrapper)).toBe('How should Magpie sound?');
    await wrapper.find('input').setValue('Robin');
    await press(wrapper, 'Warm');
    await press(wrapper, 'Continue');
    expect(aiAgentAPI.updateTrainSection.mock.lastCall[1]).toEqual({
      name: 'Robin',
      tone: 'warm',
      length: 'standard',
    });

    expect(heading(wrapper)).toBe('Ask it what your customers ask');
    await press(wrapper, 'Looks good');

    expect(heading(wrapper)).toBe('Put the chat on your website');
    await press(wrapper, 'Skip for now');

    expect(heading(wrapper)).toBe('Who sends the replies?');
    await press(wrapper, 'Turn Magpie on');
    expect(aiAgentAPI.updateInbox).toHaveBeenLastCalledWith(7, {
      mode: 'draft',
    });
    expect(heading(wrapper)).toBe('Robin is on');
    expect(readSetupProgress(1)).toEqual({});

    await press(wrapper, 'Back to Get started');
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

  it('comes back to where you stopped', async () => {
    const first = await open('/1/setup/voice');
    await press(first.wrapper, 'Continue');
    first.wrapper.unmount();
    const { wrapper } = await open('/1/setup');
    expect(heading(wrapper)).toBe('Ask it what your customers ask');
  });

  it('opens the first question when a step is not ready yet', async () => {
    inboxes = [];
    const { router } = await open('/1/setup/replies');
    expect(step(router)).toBe('website');
  });

  it('goes back with the arrow and with Escape, then out to Get started', async () => {
    const { wrapper, router } = await open('/1/setup/voice');
    await wrapper.find('[aria-label="Back"]').trigger('click');
    await flushPromises();
    expect(step(router)).toBe('learn');
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await flushPromises();
    expect(step(router)).toBe('website');
    await wrapper.find('[aria-label="Back"]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });

  it('says when this server has no agent', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: false } });
    const { wrapper } = await open('/1/setup');
    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.text().length).toBeGreaterThan(0);
  });

  it('offers another try when setup cannot load', async () => {
    aiAgentAPI.show.mockRejectedValueOnce(new Error('502'));
    const { wrapper } = await open('/1/setup');
    expect(wrapper.text()).toContain("We couldn't open setup just now.");
    await press(wrapper, 'Try again');
    expect(heading(wrapper)).toBe('What should Magpie learn from?');
  });

  describe('website', () => {
    it('asks again for something that is not an address', async () => {
      const { wrapper, router } = await open('/1/setup/website');
      await wrapper.find('input').setValue('my shop');
      await press(wrapper, 'Continue');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        "That doesn't look like a website address yet."
      );
      expect(step(router)).toBe('website');
    });

    it('says why a site could not be read and lets you go on', async () => {
      aiAgentAPI.sources.mockResolvedValue({
        data: { sources: [], portals: [] },
      });
      aiAgentAPI.addWebsite.mockRejectedValue({
        response: { data: { error: "We can't open that page." } },
      });
      const { wrapper, router } = await open('/1/setup/website');
      await press(wrapper, 'Continue');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        "We can't open that page."
      );
      await press(wrapper, 'Go on without reading it');
      expect(step(router)).toBe('learn');
    });
  });

  describe('learn', () => {
    it('waits for some content, and lets you skip', async () => {
      aiAgentAPI.sources.mockResolvedValue({
        data: { sources: [], portals: [] },
      });
      const { wrapper, router } = await open('/1/setup/learn');
      expect(button(wrapper, 'Continue').attributes('disabled')).toBeDefined();
      await press(wrapper, 'Skip for now');
      expect(step(router)).toBe('voice');
    });

    it('uploads files and shows them', async () => {
      const { wrapper } = await open('/1/setup/learn');
      const file = new File(['hi'], 'hours.pdf');
      const input = wrapper.find('input[type="file"]');
      Object.defineProperty(input.element, 'files', { value: [file] });
      aiAgentAPI.addFile.mockResolvedValue({ data: {} });
      aiAgentAPI.sources.mockResolvedValue({
        data: {
          sources: [
            WEBSITE,
            { id: 2, kind: 'file', status: 'ready', pages: 3 },
          ],
          portals: [],
        },
      });
      await input.trigger('change');
      await flushPromises();
      expect(aiAgentAPI.addFile).toHaveBeenCalledWith(file);
      expect(wrapper.text()).toContain('3 pages');
    });

    it('says why a site could not be read', async () => {
      aiAgentAPI.sources.mockResolvedValue({
        data: {
          sources: [
            {
              ...WEBSITE,
              status: 'failed',
              pages: 0,
              error: 'No pages with text were found.',
            },
          ],
          portals: [],
        },
      });
      const { wrapper } = await open('/1/setup/learn');
      expect(wrapper.text()).toContain('No pages with text were found.');
      expect(button(wrapper, 'Continue').attributes('disabled')).toBeDefined();
    });

    it('shows why a file was turned down', async () => {
      const { wrapper } = await open('/1/setup/learn');
      const input = wrapper.find('input[type="file"]');
      Object.defineProperty(input.element, 'files', {
        value: [new File(['x'], 'big.pdf')],
      });
      aiAgentAPI.addFile.mockRejectedValue({
        response: { data: { error: 'That file is too big.' } },
      });
      await input.trigger('change');
      await flushPromises();
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'That file is too big.'
      );
    });

    it('opens the import for Zendesk and marks the way back', async () => {
      const { wrapper } = await open('/1/setup/learn');
      await press(wrapper, 'Zendesk');
      expect(wrapper.find('[data-import="zendesk"]').exists()).toBe(true);
      expect(sessionStorage.getItem('magpie.setupReturn')).toBe('true');
    });
  });

  describe('voice', () => {
    it('changes the example with the tone and length', async () => {
      const { wrapper } = await open('/1/setup/voice');
      await press(wrapper, 'Formal');
      await press(wrapper, 'Short');
      expect(wrapper.find('[data-test="chat"]').text()).toContain(
        'Good afternoon. Orders arrive in 3 to 5 days.'
      );
    });

    it('needs a name', async () => {
      const { wrapper } = await open('/1/setup/voice');
      await wrapper.find('input').setValue('  ');
      expect(button(wrapper, 'Continue').attributes('disabled')).toBeDefined();
    });

    it('stays put when saving fails', async () => {
      aiAgentAPI.updateTrainSection.mockRejectedValue({
        response: { data: { error: 'Someone else changed this.' } },
      });
      const { wrapper, router } = await open('/1/setup/voice');
      await wrapper.find('input').setValue('Robin');
      await press(wrapper, 'Continue');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'Someone else changed this.'
      );
      expect(step(router)).toBe('voice');
    });
  });

  describe('try', () => {
    it('answers from the draft and names the page', async () => {
      aiAgentAPI.preview.mockResolvedValue({
        data: { reply: 'Plants.', sources: [{ title: 'About us' }] },
      });
      const { wrapper } = await open('/1/setup/try');
      await press(wrapper, 'What do you offer?');
      expect(aiAgentAPI.preview).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: 'customer', content: 'What do you offer?' }],
          useDraft: true,
        })
      );
      const chat = wrapper.find('[data-test="chat"]').text();
      expect(chat).toContain('Plants.');
      expect(chat).toContain('From About us');
    });

    it('says when Magpie would pass it to a person', async () => {
      aiAgentAPI.preview.mockResolvedValue({
        data: { reply: '', sources: [], handoff: true },
      });
      const { wrapper } = await open('/1/setup/try');
      await press(wrapper, 'Can I talk to a person?');
      expect(wrapper.text()).toContain(
        'Magpie would pass this one to your team.'
      );
    });

    it('shows why there was no answer', async () => {
      aiAgentAPI.preview.mockRejectedValue({
        response: { data: { error: 'You can try 60 messages an hour.' } },
      });
      const { wrapper } = await open('/1/setup/try');
      await press(wrapper, 'What do you offer?');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'You can try 60 messages an hour.'
      );
    });

    it('goes back to add more', async () => {
      const { wrapper, router } = await open('/1/setup/try');
      await press(wrapper, 'Teach it more');
      expect(step(router)).toBe('learn');
    });
  });

  describe('install', () => {
    it('gives the steps for each builder and copies the code', async () => {
      const { wrapper } = await open('/1/setup/install');
      expect(wrapper.text()).toContain('theme.liquid');
      await press(wrapper, 'WordPress');
      expect(wrapper.text()).toContain('WPCode');
      await press(wrapper, 'Copy');
      expect(copyTextToClipboard).toHaveBeenCalledWith(INBOX.web_widget_script);
      expect(button(wrapper, 'Copied')).toBeTruthy();
    });

    it('notices the chat on the site, then stops looking', async () => {
      vi.useFakeTimers();
      const { wrapper } = await open('/1/setup/install');
      expect(button(wrapper, 'Continue').attributes('disabled')).toBeDefined();
      aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [7] } });
      await vi.advanceTimersByTimeAsync(5000);
      await flushPromises();
      expect(wrapper.text()).toContain('Found it. The chat is on your site.');
      expect(
        button(wrapper, 'Continue').attributes('disabled')
      ).toBeUndefined();
      const calls = aiAgentAPI.setup.mock.calls.length;
      await vi.advanceTimersByTimeAsync(20000);
      expect(aiAgentAPI.setup.mock.calls).toHaveLength(calls);
    });

    it('does not count the chat on another website', async () => {
      aiAgentAPI.setup.mockResolvedValue({ data: { widget_seen: [8] } });
      const { wrapper } = await open('/1/setup/install');
      expect(wrapper.text()).toContain('Waiting to see it on your site.');
    });

    it('writes the email for a developer', async () => {
      const { wrapper } = await open('/1/setup/install');
      const link = wrapper.find('a[href^="mailto:"]').attributes('href');
      expect(decodeURIComponent(link)).toContain(INBOX.web_widget_script);
    });
  });

  describe('replies', () => {
    it('keeps Auto closed until the test passes, and says why', async () => {
      const { wrapper } = await open('/1/setup/replies');
      const auto = wrapper.findAll('[role="radio"]')[1];
      expect(auto.attributes('aria-disabled')).toBe('true');
      expect(auto.text()).toContain('Auto unlocks after a test.');
      await auto.trigger('click');
      expect(auto.attributes('aria-checked')).toBe('false');
    });

    it('turns on Auto once it is open', async () => {
      aiAgentAPI.summary.mockResolvedValue({
        data: { auto: { allowed: true, reason: null } },
      });
      const { wrapper } = await open('/1/setup/replies');
      await wrapper.findAll('[role="radio"]')[1].trigger('click');
      expect(wrapper.text()).toContain('Checks pass');
      await press(wrapper, 'Turn Magpie on');
      expect(aiAgentAPI.updateInbox).toHaveBeenLastCalledWith(7, {
        mode: 'auto',
      });
      expect(wrapper.text()).toContain('Magpie will answer the next customer');
    });

    it('shows the reason and stays when turning on fails', async () => {
      aiAgentAPI.updateInbox.mockRejectedValue({
        response: { data: { error: 'Try again in a minute.' } },
      });
      const { wrapper, router } = await open('/1/setup/replies');
      await press(wrapper, 'Turn Magpie on');
      expect(wrapper.find('[role="alert"]').text()).toContain(
        'Try again in a minute.'
      );
      expect(step(router)).toBe('replies');
    });

    it('says when other changes still need publishing', async () => {
      aiAgentAPI.train.mockResolvedValue({
        data: { unpublished: ['basics', 'guidance'] },
      });
      const { wrapper } = await open('/1/setup/replies');
      await press(wrapper, 'Turn Magpie on');
      expect(wrapper.text()).toContain('You had other changes waiting');
    });
  });
});
