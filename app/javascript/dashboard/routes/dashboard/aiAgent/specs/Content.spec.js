import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Content from '../pages/Content.vue';
import ImportDialog from '../components/ImportDialog.vue';
import { menuSelect, pickOption } from './menuSelect';

withFullI18n();

const replace = vi.fn();
const push = vi.fn();
let query = {};

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRoute: () => ({ query }),
  useRouter: () => ({ replace, push }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    sources: vi.fn(),
    gaps: vi.fn(),
    addWebsite: vi.fn(),
    addFile: vi.fn(),
    readSource: vi.fn(),
    removeSource: vi.fn(),
    addSnippet: vi.fn(),
    updateSnippet: vi.fn(),
    setSourceUse: vi.fn(),
    setPortalUse: vi.fn(),
    dismissGap: vi.fn(),
    importChoices: vi.fn(),
    addImport: vi.fn(),
    setImportSettings: vi.fn(),
    connectApp: vi.fn(),
    apps: vi.fn(),
  },
}));

const source = (id, kind, title, over = {}) => ({
  id,
  kind,
  name: title,
  title,
  use_for_magpie: true,
  status: 'ready',
  error: null,
  pages: 12,
  ...over,
});
const SOURCES = [
  source(11, 'website', 'example.com'),
  source(12, 'file', 'Refunds.pdf', { pages: 3 }),
  source(13, 'snippet', 'Refund window', { pages: 1, body: 'Thirty days.' }),
];
const PORTALS = [
  { slug: 'docs', name: 'Docs', articles: 9, use_for_magpie: true },
];
const GAP = {
  id: 4,
  conversation_id: 8,
  question: 'Can I pay with crypto?',
  answer: 'Card only.',
};

const mountPage = async ({ sources = SOURCES, gaps = [] } = {}) => {
  aiAgentAPI.sources.mockResolvedValue({
    data: { sources, portals: PORTALS },
  });
  aiAgentAPI.gaps.mockResolvedValue({ data: { gaps } });
  const wrapper = mount(Content, {
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const rows = wrapper =>
  wrapper.findAll('tbody tr').map(tr => {
    const cells = tr.findAll('td');
    return {
      title: cells[0].text(),
      type: cells[1].text(),
      status: cells[2].text(),
    };
  });
const switchFor = (wrapper, title) =>
  wrapper.find(`button[role="switch"][aria-label="Use ${title} for Magpie"]`);
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(b => b.text() === text);

describe('AI Agent → Content', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    query = {};
    sessionStorage.clear();
    document.body.innerHTML = '';
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('lists help centers first, then other sources, with their types', async () => {
    const wrapper = await mountPage();
    expect(rows(wrapper).map(r => [r.title, r.type])).toEqual([
      ['Docs', 'Help center'],
      ['example.com', 'Website'],
      ['Refunds.pdf', 'File'],
      ['Refund window', 'Snippet'],
    ]);
    expect(rows(wrapper)[0].status).toContain('Help center · 9 articles');
    expect(rows(wrapper)[1].status).toContain('Ready · 12 pages');
  });

  it('shows reading and failed states', async () => {
    const wrapper = await mountPage({
      sources: [
        source(1, 'website', 'a.com', { status: 'reading' }),
        source(2, 'file', 'b.pdf', { status: 'failed', error: 'No text.' }),
      ],
    });
    expect(rows(wrapper)[1].status).toContain('Reading…');
    expect(rows(wrapper)[2].status).toContain('Failed: No text.');
  });

  it('switching a source off calls setSourceUse', async () => {
    aiAgentAPI.setSourceUse.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('used by Magpie');
    await switchFor(wrapper, 'example.com').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setSourceUse).toHaveBeenCalledWith(11, false);
    expect(switchFor(wrapper, 'example.com').attributes('aria-checked')).toBe(
      'false'
    );
  });

  it('switching a help center off calls setPortalUse', async () => {
    aiAgentAPI.setPortalUse.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await switchFor(wrapper, 'Docs').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setPortalUse).toHaveBeenCalledWith('docs', false);
  });

  it('puts the switch back and says why when saving fails', async () => {
    aiAgentAPI.setSourceUse.mockRejectedValue({
      response: { data: { error: 'Nope.' } },
    });
    const wrapper = await mountPage();
    await switchFor(wrapper, 'example.com').trigger('click');
    await flushPromises();
    expect(useAlert).toHaveBeenCalledWith('Nope.');
    expect(switchFor(wrapper, 'example.com').attributes('aria-checked')).toBe(
      'true'
    );
  });

  it('Add as snippet opens the editor filled from the gap and closes the gap on save', async () => {
    aiAgentAPI.addSnippet.mockResolvedValue({ data: {} });
    const wrapper = await mountPage({ gaps: [GAP] });
    await buttonByText(wrapper, 'Add as snippet').trigger('click');
    await flushPromises();
    expect(wrapper.find('input[aria-label="Title"]').element.value).toBe(
      'Can I pay with crypto?'
    );
    expect(wrapper.find('textarea').element.value).toBe('Card only.');
    aiAgentAPI.gaps.mockResolvedValue({ data: { gaps: [] } });
    await buttonByText(wrapper, 'Save snippet').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.addSnippet).toHaveBeenCalledWith({
      title: 'Can I pay with crypto?',
      body: 'Card only.',
      gapId: 4,
    });
    expect(wrapper.text()).not.toContain('Recommendations');
  });

  it('cuts a long question to 120 characters for the title', async () => {
    const wrapper = await mountPage({
      gaps: [{ ...GAP, question: 'q'.repeat(150) }],
    });
    await buttonByText(wrapper, 'Add as snippet').trigger('click');
    await flushPromises();
    expect(
      wrapper.find('input[aria-label="Title"]').element.value
    ).toHaveLength(120);
  });

  it('dismissing a recommendation removes it', async () => {
    aiAgentAPI.dismissGap.mockResolvedValue({});
    const wrapper = await mountPage({ gaps: [GAP] });
    await buttonByText(wrapper, 'Dismiss').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.dismissGap).toHaveBeenCalledWith(4);
    expect(wrapper.text()).not.toContain('Can I pay with crypto?');
  });

  it('hides Recommendations when there are no gaps', async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).not.toContain('Recommendations');
  });

  it('filters the table by search text and by type', async () => {
    const wrapper = await mountPage();
    await wrapper.find('input[type="search"]').setValue('refund');
    expect(rows(wrapper).map(r => r.title)).toEqual([
      'Refunds.pdf',
      'Refund window',
    ]);
    await pickOption(menuSelect(wrapper, 'Type'), 'snippet');
    expect(rows(wrapper).map(r => r.title)).toEqual(['Refund window']);
  });

  it('adds a website from the Website card and reloads', async () => {
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await wrapper.find('[data-test="add-website"]').trigger('click');
    await wrapper
      .find('input[type="url"]')
      .setValue(' https://shop.example.com ');
    await buttonByText(wrapper, 'Add website').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.addWebsite).toHaveBeenCalledWith(
      'https://shop.example.com'
    );
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(2);
  });

  it('uploads the chosen file', async () => {
    aiAgentAPI.addFile.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    const chosen = new File(['Returns.'], 'Returns.txt', {
      type: 'text/plain',
    });
    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, 'files', { value: [chosen] });
    await input.trigger('change');
    await flushPromises();
    expect(aiAgentAPI.addFile).toHaveBeenCalledWith(chosen);
  });

  it('reads a website again and deletes a snippet from the row menu', async () => {
    aiAgentAPI.readSource.mockResolvedValue({});
    aiAgentAPI.removeSource.mockResolvedValue({});
    const wrapper = await mountPage();
    await wrapper
      .find('button[aria-label="Actions for example.com"]')
      .trigger('click');
    await buttonByText(wrapper, 'Read again').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.readSource).toHaveBeenCalledWith(11);

    await wrapper
      .find('button[aria-label="Actions for Refund window"]')
      .trigger('click');
    await buttonByText(wrapper, 'Delete').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.removeSource).toHaveBeenCalledWith(13);
  });

  // A browser updates the page between two click listeners, so a menu that another row closes is gone before its item hears
  // the click. A click on the menu itself shows that without a browser.
  it("keeps a row's menu open while it is clicked, with other rows around it", async () => {
    const wrapper = await mountPage();
    await wrapper
      .find('button[aria-label="Actions for Refunds.pdf"]')
      .trigger('click');
    await new Promise(resolve => {
      setTimeout(resolve);
    });
    buttonByText(wrapper, 'Delete').element.parentElement.click();
    await flushPromises();
    expect(buttonByText(wrapper, 'Delete')).toBeDefined();
  });

  it('edits a snippet through updateSnippet', async () => {
    aiAgentAPI.updateSnippet.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await wrapper
      .find('button[aria-label="Actions for Refund window"]')
      .trigger('click');
    await buttonByText(wrapper, 'Edit').trigger('click');
    await flushPromises();
    expect(wrapper.find('textarea').element.value).toBe('Thirty days.');
    await wrapper.find('textarea').setValue('Sixty days.');
    await buttonByText(wrapper, 'Save snippet').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.updateSnippet).toHaveBeenCalledWith(13, {
      title: 'Refund window',
      body: 'Sixty days.',
    });
  });

  it('checks again while something is being read', async () => {
    vi.useFakeTimers();
    await mountPage({
      sources: [source(1, 'website', 'a.com', { status: 'reading' })],
    });
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(aiAgentAPI.sources).toHaveBeenCalledTimes(2);
  });

  describe('imports', () => {
    const importSource = (id, kind, over = {}) =>
      source(id, kind, kind, {
        provider: kind === 'confluence' ? 'atlassian' : kind,
        found: 12,
        settings: {},
        ...over,
      });

    it('shows eight add tiles, the imports with their real logos', async () => {
      const wrapper = await mountPage();
      const tiles = wrapper.findAll('[data-test^="add-"]');
      expect(tiles.map(tile => tile.text())).toEqual([
        'Website',
        'File',
        'Snippet',
        'Shopify',
        'Zendesk',
        'Intercom',
        'Notion',
        'Confluence',
      ]);
      expect(
        wrapper
          .find('[data-test="add-notion"] img[data-logo="notion"]')
          .exists()
      ).toBe(true);
      expect(
        wrapper.find('[data-test="add-website"]').attributes('aria-description')
      ).toBe('Sync pages from your site');
    });

    it('disables the card of a kind already imported', async () => {
      const wrapper = await mountPage({
        sources: [importSource(1, 'notion')],
      });
      const card = wrapper.find('[data-test="add-notion"]');
      expect(card.element.disabled).toBe(true);
      expect(card.find('[aria-label="Imported"]').exists()).toBe(true);
    });

    it('opens the picker after coming back from Notion sign-in', async () => {
      query = {
        app: 'notion',
        result: 'connected',
        message: 'Notion is connected.',
      };
      sessionStorage.setItem('magpie.importSignIn', 'notion');
      aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: [] } });
      const wrapper = await mountPage();
      expect(wrapper.findComponent(ImportDialog).props('kind')).toBe('notion');
      expect(replace).toHaveBeenCalledWith({ query: {} });
      expect(sessionStorage.getItem('magpie.importSignIn')).toBeNull();
    });

    it('imports Shopify straight after a sign-in started from the Import dialog', async () => {
      query = { app: 'shopify', result: 'connected', message: 'ok' };
      sessionStorage.setItem('magpie.importSignIn', 'shopify');
      aiAgentAPI.addImport.mockResolvedValue({ data: {} });
      const wrapper = await mountPage();
      expect(aiAgentAPI.addImport).toHaveBeenCalledWith({ kind: 'shopify' });
      expect(wrapper.findComponent(ImportDialog).exists()).toBe(false);
    });

    it('goes back to the setup wizard when the sign-in started there', async () => {
      query = { app: 'intercom', result: 'connected', message: '' };
      sessionStorage.setItem('magpie.importSignIn', 'intercom');
      sessionStorage.setItem('magpie.setupReturn', 'true');
      aiAgentAPI.addImport.mockResolvedValue({ data: {} });
      await mountPage({ sources: [] });
      expect(aiAgentAPI.addImport).toHaveBeenCalledWith({ kind: 'intercom' });
      expect(push).toHaveBeenCalledWith({
        name: 'ai_agent_setup',
        params: { step: 'learn' },
      });
      expect(sessionStorage.getItem('magpie.setupReturn')).toBeNull();
    });

    it('stays on Content when the page is opened by hand', async () => {
      query = {};
      sessionStorage.setItem('magpie.setupReturn', 'true');
      await mountPage();
      expect(push).not.toHaveBeenCalled();
      sessionStorage.clear();
    });

    it('only says how it went when the sign-in was not started here', async () => {
      query = {
        app: 'notion',
        result: 'connected',
        message: 'Notion is connected.',
      };
      sessionStorage.setItem('magpie.importSignIn', 'shopify');
      const wrapper = await mountPage();
      expect(useAlert).toHaveBeenCalledWith('Notion is connected.');
      expect(aiAgentAPI.importChoices).not.toHaveBeenCalled();
      expect(aiAgentAPI.addImport).not.toHaveBeenCalled();
      expect(wrapper.findComponent(ImportDialog).exists()).toBe(false);
      expect(sessionStorage.getItem('magpie.importSignIn')).toBe('shopify');
    });

    it('shows the error when the import after sign-in fails', async () => {
      query = { app: 'intercom', result: 'connected', message: 'ok' };
      sessionStorage.setItem('magpie.importSignIn', 'intercom');
      aiAgentAPI.addImport.mockRejectedValue({
        response: { data: { error: 'Nothing to import.' } },
      });
      await mountPage();
      expect(aiAgentAPI.addImport).toHaveBeenCalledWith({ kind: 'intercom' });
      expect(useAlert).toHaveBeenCalledWith('Nothing to import.');
    });

    it('skips the sign-in return when the list did not load', async () => {
      query = { app: 'notion', result: 'connected', message: 'ok' };
      sessionStorage.setItem('magpie.importSignIn', 'notion');
      aiAgentAPI.sources.mockRejectedValue({});
      aiAgentAPI.gaps.mockResolvedValue({ data: { gaps: [] } });
      const wrapper = mount(Content, {
        attachTo: document.body,
        global: {
          stubs: { TeleportWithDirection: { template: '<div><slot /></div>' } },
        },
      });
      await flushPromises();
      expect(wrapper.findComponent(ImportDialog).exists()).toBe(false);
    });

    it('maps Atlassian back to Confluence', async () => {
      query = { app: 'atlassian', result: 'connected', message: 'ok' };
      sessionStorage.setItem('magpie.importSignIn', 'confluence');
      aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: [] } });
      const wrapper = await mountPage();
      expect(wrapper.findComponent(ImportDialog).props('kind')).toBe(
        'confluence'
      );
    });

    it('shows the message when the sign-in failed', async () => {
      query = {
        app: 'notion',
        result: 'failed',
        message: 'The sign-in was cancelled.',
      };
      const wrapper = await mountPage();
      expect(useAlert).toHaveBeenCalledWith('The sign-in was cancelled.');
      expect(wrapper.findComponent(ImportDialog).exists()).toBe(false);
    });

    it('reads an existing import again after signing in again', async () => {
      query = { app: 'shopify', result: 'connected', message: 'ok' };
      sessionStorage.setItem('magpie.importSignIn', 'shopify');
      aiAgentAPI.readSource.mockResolvedValue({});
      const wrapper = await mountPage({
        sources: [importSource(7, 'shopify')],
      });
      expect(aiAgentAPI.readSource).toHaveBeenCalledWith(7);
      expect(wrapper.findComponent(ImportDialog).exists()).toBe(false);
    });

    it('shows the count when the limit was reached', async () => {
      const wrapper = await mountPage({
        sources: [importSource(1, 'shopify', { pages: 500, found: 812 })],
      });
      expect(rows(wrapper)[1].status).toContain('500 of 812 read');
    });

    it('shows a reconnect button when sign-in was lost', async () => {
      aiAgentAPI.apps.mockResolvedValue({ data: { apps: [] } });
      const wrapper = await mountPage({
        sources: [
          importSource(1, 'shopify', {
            status: 'failed',
            error: 'Sign in to Shopify again.',
          }),
        ],
      });
      expect(rows(wrapper)[1].status).toContain(
        'Failed: Sign in to Shopify again.'
      );
      await buttonByText(wrapper, 'Sign in again').trigger('click');
      await flushPromises();
      const dialog = wrapper.findComponent(ImportDialog);
      expect(dialog.props('kind')).toBe('shopify');
      expect(dialog.props('source').id).toBe(1);
    });

    it('changes the picks of a Notion import from the row menu', async () => {
      aiAgentAPI.importChoices.mockResolvedValue({
        data: { choices: [{ id: 'p1', title: 'Returns', parent: null }] },
      });
      const wrapper = await mountPage({
        sources: [importSource(1, 'notion', { settings: { pageIds: ['p1'] } })],
      });
      await wrapper
        .find('button[aria-label="Actions for notion"]')
        .trigger('click');
      await buttonByText(wrapper, 'Change pages').trigger('click');
      await flushPromises();
      expect(wrapper.findComponent(ImportDialog).props('kind')).toBe('notion');
    });
  });
});
