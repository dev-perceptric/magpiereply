import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import BuildMyAgent from '../components/BuildMyAgent.vue';
import ImportDialog from '../components/ImportDialog.vue';
import { change, changeSet } from './changes';

withFullI18n();

const { alert } = vi.hoisted(() => ({ alert: vi.fn() }));
vi.mock('dashboard/composables', () => ({ useAlert: alert }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    sources: vi.fn(),
    addWebsite: vi.fn(),
    addFile: vi.fn(),
    removeSource: vi.fn(),
    setPortalUse: vi.fn(),
    aiUsage: vi.fn(),
    startBuild: vi.fn(),
    changeSet: vi.fn(),
  },
}));

const website = (over = {}) => ({
  id: 1,
  kind: 'website',
  title: null,
  name: 'example.com',
  status: 'ready',
  error: null,
  pages: 12,
  found: 12,
  use_for_magpie: true,
  ...over,
});
const portal = {
  slug: 'help',
  name: 'Acme Help',
  articles: 4,
  use_for_magpie: false,
};
const sourcesAre = (sources, portals = []) =>
  aiAgentAPI.sources.mockResolvedValue({ data: { sources, portals } });

const page = { template: '<div />' };
let router;
let wrapper;
const reloadNeeds = vi.fn();
const mountCard = async (props = {}) => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: page },
      { path: '/review/:setId', name: 'ai_agent_review', component: page },
      { path: '/glossary', name: 'ai_agent_glossary', component: page },
    ],
  });
  await router.push('/');
  wrapper = mount(BuildMyAgent, {
    props,
    global: {
      plugins: [router],
      stubs: {
        ImportDialog: true,
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
      provide: { aiAgent: { trainChanged: ref(0), reloadNeeds } },
    },
  });
  await flushPromises();
  return wrapper;
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const row = key => wrapper.find(`[data-test="build-${key}"]`);

describe('BuildMyAgent', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    sourcesAre([website()]);
    aiAgentAPI.aiUsage.mockResolvedValue({
      data: {
        requests_used: 0,
        requests_limit: 200,
        builds_used: 1,
        builds_limit: 5,
        resets_on: '2027-01-01',
      },
    });
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it('shows each source on its own row with its status', async () => {
    sourcesAre(
      [
        website(),
        website({
          id: 2,
          kind: 'file',
          name: 'faq.pdf',
          status: 'failed',
          error: 'The file is empty.',
        }),
        website({
          id: 3,
          kind: 'zendesk',
          name: 'Zendesk',
          pages: 1,
          found: 1,
        }),
        website({ id: 4, kind: 'snippet', name: 'Hours' }),
      ],
      [portal]
    );
    await mountCard();
    expect(row('website').text()).toContain('example.com');
    expect(row('website').text()).toContain('Ready · 12 pages');
    expect(row('files').text()).toContain('faq.pdf');
    expect(row('files').text()).toContain('Failed: The file is empty.');
    expect(row('help_center').text()).toContain('Acme Help');
    expect(row('help_center').text()).toContain('Ready · 1 page');
    expect(row('shopify').text()).not.toContain('Ready');
    expect(wrapper.text()).not.toContain('Hours');
  });

  it('adds a website and shows it reading', async () => {
    sourcesAre([]);
    await mountCard();
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    sourcesAre([website({ status: 'reading' })]);
    await row('website').find('input').setValue(' https://example.com ');
    await row('website').find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith('https://example.com');
    expect(row('website').text()).toContain('Reading…');
    expect(row('website').find('input').element.value).toBe('');
  });

  it('keeps the address when a website is refused', async () => {
    await mountCard();
    aiAgentAPI.addWebsite.mockRejectedValue({
      response: { data: { error: 'That address is private.' } },
    });
    await row('website').find('input').setValue('http://10.0.0.1');
    await row('website').find('form').trigger('submit');
    await flushPromises();
    expect(alert).toHaveBeenCalledWith('That address is private.');
    expect(row('website').find('input').element.value).toBe('http://10.0.0.1');
  });

  it('uploads each file picked', async () => {
    await mountCard();
    aiAgentAPI.addFile.mockResolvedValue({ data: {} });
    const files = [new File(['a'], 'a.pdf'), new File(['b'], 'b.pdf')];
    const input = row('files').find('input[type="file"]');
    Object.defineProperty(input.element, 'files', { value: files });
    await input.trigger('change');
    await flushPromises();
    expect(aiAgentAPI.addFile.mock.calls).toEqual([[files[0]], [files[1]]]);
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(2);
  });

  it('deletes a file once confirmed, and keeps it when that fails', async () => {
    const file = website({ id: 2, kind: 'file', name: 'faq.pdf' });
    sourcesAre([website(), file]);
    await mountCard();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    const ask = () =>
      row('files').find('button[aria-label="Delete faq.pdf"]').trigger('click');
    const confirm = async () => {
      await wrapper.findComponent(Dialog).vm.$emit('confirm');
      await flushPromises();
    };

    await ask();
    expect(aiAgentAPI.removeSource).not.toHaveBeenCalled();
    aiAgentAPI.removeSource.mockRejectedValueOnce({
      response: { data: { error: 'Try again.' } },
    });
    await confirm();
    expect(alert).toHaveBeenCalledWith('Try again.');
    expect(row('files').text()).toContain('faq.pdf');

    aiAgentAPI.removeSource.mockResolvedValueOnce({});
    sourcesAre([website()]);
    await confirm();
    expect(aiAgentAPI.removeSource).toHaveBeenLastCalledWith(2);
    expect(row('files').text()).not.toContain('faq.pdf');
    expect(row('website').text()).toContain('example.com');
    expect(reloadNeeds).toHaveBeenCalledTimes(1);
  });

  it('switches a help center, and puts it back when that fails', async () => {
    sourcesAre([], [portal]);
    await mountCard();
    aiAgentAPI.setPortalUse.mockResolvedValueOnce({ data: {} });
    const toggle = () => row('help_center').find('[role="switch"]');
    await toggle().trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setPortalUse).toHaveBeenCalledWith('help', true);
    expect(toggle().attributes('aria-checked')).toBe('true');
    aiAgentAPI.setPortalUse.mockRejectedValueOnce(new Error('offline'));
    await toggle().trigger('click');
    await flushPromises();
    expect(toggle().attributes('aria-checked')).toBe('true');
    expect(alert).toHaveBeenCalled();
  });

  it('connects Zendesk, Intercom and Shopify through the import dialog', async () => {
    sourcesAre([website({ kind: 'intercom', name: 'Intercom' })]);
    await mountCard();
    expect(button('Connect Intercom')).toBeUndefined();
    await button('Connect Zendesk').trigger('click');
    expect(wrapper.findComponent(ImportDialog).props('kind')).toBe('zendesk');
    await wrapper.findComponent(ImportDialog).vm.$emit('close');
    await button('Connect Shopify').trigger('click');
    expect(wrapper.findComponent(ImportDialog).props('kind')).toBe('shopify');
    await wrapper.findComponent(ImportDialog).vm.$emit('saved');
    await flushPromises();
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(2);
  });

  it('build waits while content is reading', async () => {
    sourcesAre([website({ status: 'reading' })]);
    await mountCard();
    expect(button('Build my agent').element.disabled).toBe(true);
    sourcesAre([website()]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(button('Build my agent').element.disabled).toBe(false);
  });

  it('sends the conversations choice, off until someone picks it', async () => {
    aiAgentAPI.startBuild.mockRejectedValue(new Error('offline'));
    await mountCard();
    await button('Build my agent').trigger('click');
    await flushPromises();
    await wrapper.find('[data-test="read-conversations"]').trigger('click');
    await button('Build my agent').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.startBuild.mock.calls).toEqual([
      [{ includeConversations: false }],
      [{ includeConversations: true }],
    ]);
  });

  it('says how many builds are left', async () => {
    await mountCard();
    expect(wrapper.text()).toContain('4 builds left this month');
  });

  it('polls until ready and links to the review', async () => {
    const working = changeSet({ status: 'working', stage: 'reading' });
    aiAgentAPI.startBuild.mockResolvedValue({ data: { set: working } });
    aiAgentAPI.changeSet
      .mockResolvedValueOnce({
        data: { set: { ...working, stage: 'drafting' }, changes: [] },
      })
      .mockResolvedValue({
        data: { set: changeSet(), changes: [change(), change({ id: 2 })] },
      });
    await mountCard();
    await button('Build my agent').trigger('click');
    await flushPromises();
    const current = () => wrapper.find('[aria-current="step"]').text();
    expect(current()).toContain('Reading your content');
    expect(button('Build my agent')).toBeUndefined();
    await vi.advanceTimersByTimeAsync(5000);
    expect(current()).toContain('Drafting');
    await vi.advanceTimersByTimeAsync(5000);
    await button('Review 2 drafts').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/review/7');
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.changeSet).toHaveBeenCalledTimes(2);
  });

  it('says so when a build found nothing to add', async () => {
    aiAgentAPI.startBuild.mockResolvedValue({
      data: { set: changeSet({ status: 'working' }) },
    });
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet(), changes: [] },
    });
    await mountCard();
    await button('Build my agent').trigger('click');
    await flushPromises();
    await vi.advanceTimersByTimeAsync(5000);
    expect(wrapper.text()).toContain("Magpie didn't find anything to change.");
    expect(button('Build my agent')).toBeDefined();
  });

  it('says which pages a build could not finish, beside its drafts', async () => {
    aiAgentAPI.changeSet.mockResolvedValue({
      data: {
        set: changeSet({ missed_sections: ['glossary'] }),
        changes: [change()],
      },
    });
    await mountCard({ running: changeSet({ status: 'working' }) });
    await vi.advanceTimersByTimeAsync(5000);
    const missed = wrapper.find('[data-test="missed"]');
    expect(missed.find('a').text()).toBe('Glossary');
    expect(button('Review 1 draft')).toBeDefined();
  });

  it('does not say it found nothing when part of the build failed', async () => {
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet({ missed_sections: ['glossary'] }), changes: [] },
    });
    await mountCard({ running: changeSet({ status: 'working' }) });
    await vi.advanceTimersByTimeAsync(5000);
    expect(wrapper.find('[data-test="missed"]').exists()).toBe(true);
    expect(wrapper.text()).not.toContain("didn't find anything");
  });

  it('picks up a build that was already running', async () => {
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet(), changes: [change()] },
    });
    await mountCard({ running: changeSet({ status: 'working' }) });
    expect(wrapper.find('[aria-current="step"]').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(button('Review 1 draft')).toBeDefined();
  });

  it('shows why a build failed and tries again', async () => {
    aiAgentAPI.changeSet.mockResolvedValue({
      data: {
        set: changeSet({
          status: 'failed',
          error: "Magpie couldn't finish building.",
        }),
        changes: [],
      },
    });
    await mountCard({ running: changeSet({ status: 'working' }) });
    await vi.advanceTimersByTimeAsync(5000);
    expect(wrapper.find('[role="alert"]').text()).toBe(
      "Magpie couldn't finish building."
    );
    aiAgentAPI.startBuild.mockResolvedValue({
      data: { set: changeSet({ id: 8, status: 'working' }) },
    });
    await button('Try again').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.startBuild).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('shows the build limit sentence on 429', async () => {
    const sentence =
      "You've used this month's 5 builds. They come back on January 1.";
    aiAgentAPI.startBuild.mockRejectedValue({
      response: { status: 429, data: { error: sentence } },
    });
    await mountCard();
    await button('Build my agent').trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toBe(sentence);
  });

  it('stops asking once the page is left', async () => {
    sourcesAre([website({ status: 'reading' })]);
    await mountCard({ running: changeSet({ status: 'working' }) });
    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(1);
    expect(aiAgentAPI.changeSet).not.toHaveBeenCalled();
  });
});
