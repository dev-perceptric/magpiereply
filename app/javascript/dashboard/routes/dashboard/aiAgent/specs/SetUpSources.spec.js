import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import SetUpSources from '../components/SetUpSources.vue';
import ImportDialog from '../components/ImportDialog.vue';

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
  wrapper = mount(SetUpSources, {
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
const row = key => wrapper.find(`[data-test="source-${key}"]`);

describe('SetUpSources', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    sourcesAre([website()]);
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

  it('saves the address still in the box, typed the short way', async () => {
    await mountCard();
    expect(await wrapper.vm.saveTyped(null)).toBe(true);
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    await row('website').find('input').setValue('yourshop.com');
    expect(await wrapper.vm.saveTyped(null)).toBe(true);
    expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith('https://yourshop.com');
    aiAgentAPI.addWebsite.mockRejectedValue(new Error('offline'));
    await row('website').find('input').setValue('yourshop.com');
    expect(await wrapper.vm.saveTyped(null)).toBe(false);
  });

  it('asks a new account for its website only', async () => {
    await mountCard({ isConnected: false });
    expect(aiAgentAPI.sources).not.toHaveBeenCalled();
    expect(row('files').exists()).toBe(false);
    const save = vi
      .fn()
      .mockResolvedValue({ isSaved: false, isBadAddress: true });
    await row('website').find('input').setValue('my shop');
    expect(await wrapper.vm.saveTyped(save)).toBe(false);
    expect(alert).toHaveBeenCalledWith(
      "That doesn't look like a website address yet. Try something like yourshop.com."
    );
    save.mockResolvedValue({ isSaved: true });
    expect(await wrapper.vm.saveTyped(save)).toBe(true);
    expect(save).toHaveBeenCalledWith('my shop');
    await wrapper.setProps({ isConnected: true });
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(1);
  });

  it('stops asking once the page is left', async () => {
    sourcesAre([website({ status: 'reading' })]);
    await mountCard();
    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(1);
  });
});
