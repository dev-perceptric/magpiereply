import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Content from '../pages/Content.vue';

withFullI18n();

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

  it('switching a source off calls setSourceUse and updates the header', async () => {
    aiAgentAPI.setSourceUse.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain('4 used by Magpie · 0 switched off');
    await switchFor(wrapper, 'example.com').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.setSourceUse).toHaveBeenCalledWith(11, false);
    expect(wrapper.text()).toContain('3 used by Magpie · 1 switched off');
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
    expect(wrapper.text()).toContain('4 used by Magpie · 0 switched off');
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
    await wrapper.find('select').setValue('snippet');
    expect(rows(wrapper).map(r => r.title)).toEqual(['Refund window']);
  });

  it('adds a website from the Website card and reloads', async () => {
    aiAgentAPI.addWebsite.mockResolvedValue({ data: {} });
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'WebsiteSync pages from your site').trigger(
      'click'
    );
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
});
