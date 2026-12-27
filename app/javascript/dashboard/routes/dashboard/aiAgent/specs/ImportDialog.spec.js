import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ImportDialog from '../components/ImportDialog.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    apps: vi.fn(),
    addImport: vi.fn(),
    importChoices: vi.fn(),
    setImportSettings: vi.fn(),
    connectApp: vi.fn(),
  },
}));

const CHOICES = [
  { id: 'p1', title: 'Returns', parent: null },
  { id: 'p2', title: 'Shipping', parent: null },
];

const mountDialog = async props => {
  const wrapper = mount(ImportDialog, {
    props,
    attachTo: document.body,
    global: {
      stubs: { TeleportWithDirection: { template: '<div><slot /></div>' } },
    },
  });
  await flushPromises();
  return wrapper;
};
const submit = async wrapper => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};
const checkboxFor = (wrapper, title) =>
  wrapper
    .findAll('label')
    .find(label => label.text() === title)
    .find('input');

describe('ImportDialog', () => {
  const assign = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    document.body.innerHTML = '';
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { assign },
      configurable: true,
    });
  });

  it('adds a Zendesk import from the help center address', async () => {
    aiAgentAPI.addImport.mockResolvedValue({ data: {} });
    const wrapper = await mountDialog({ kind: 'zendesk', source: null });
    await wrapper.find('input[type="url"]').setValue(' https://help.acme.com ');
    await submit(wrapper);
    expect(aiAgentAPI.addImport).toHaveBeenCalledWith({
      kind: 'zendesk',
      url: 'https://help.acme.com',
      settings: undefined,
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it('asks Notion to sign in when the choices need it', async () => {
    aiAgentAPI.importChoices.mockRejectedValue({
      response: { status: 409, data: { error: 'Sign in to Notion first.' } },
    });
    aiAgentAPI.connectApp.mockResolvedValue({
      data: { authorize_url: 'https://notion.example/auth' },
    });
    const wrapper = await mountDialog({ kind: 'notion', source: null });
    expect(wrapper.text()).toContain('Sign in to Notion');
    await submit(wrapper);
    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith('notion', undefined);
    expect(assign).toHaveBeenCalledWith('https://notion.example/auth');
    expect(sessionStorage.getItem('magpie.importSignIn')).toBe('notion');
  });

  it('saves picked pages', async () => {
    aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: CHOICES } });
    aiAgentAPI.addImport.mockResolvedValue({ data: {} });
    const wrapper = await mountDialog({ kind: 'notion', source: null });
    await checkboxFor(wrapper, 'Returns').setValue(true);
    await submit(wrapper);
    expect(aiAgentAPI.addImport).toHaveBeenCalledWith({
      kind: 'notion',
      url: undefined,
      settings: { page_ids: ['p1'] },
    });
  });

  it('needs at least one pick', async () => {
    aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: CHOICES } });
    const wrapper = await mountDialog({ kind: 'confluence', source: null });
    expect(wrapper.text()).toContain('Pick the spaces Magpie should read.');
    expect(wrapper.find('button[type="submit"]').element.disabled).toBe(true);
  });

  it('starts from the saved picks and updates the settings', async () => {
    aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: CHOICES } });
    aiAgentAPI.setImportSettings.mockResolvedValue({ data: {} });
    const wrapper = await mountDialog({
      kind: 'notion',
      source: { id: 9, kind: 'notion', settings: { pageIds: ['p1'] } },
    });
    expect(checkboxFor(wrapper, 'Returns').element.checked).toBe(true);
    await checkboxFor(wrapper, 'Shipping').setValue(true);
    await submit(wrapper);
    expect(aiAgentAPI.setImportSettings).toHaveBeenCalledWith(9, {
      page_ids: ['p1', 'p2'],
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it('drops saved picks the sign-in can no longer see', async () => {
    aiAgentAPI.importChoices.mockResolvedValue({ data: { choices: CHOICES } });
    const wrapper = await mountDialog({
      kind: 'notion',
      source: { id: 9, kind: 'notion', settings: { pageIds: ['gone'] } },
    });
    expect(wrapper.find('button[type="submit"]').element.disabled).toBe(true);
    await checkboxFor(wrapper, 'Returns').setValue(true);
    aiAgentAPI.setImportSettings.mockResolvedValue({ data: {} });
    await submit(wrapper);
    expect(aiAgentAPI.setImportSettings).toHaveBeenCalledWith(9, {
      page_ids: ['p1'],
    });
  });

  it('imports Shopify straight away when the store is connected', async () => {
    aiAgentAPI.apps.mockResolvedValue({
      data: { apps: [{ provider: 'shopify', status: 'connected' }] },
    });
    aiAgentAPI.addImport.mockResolvedValue({ data: {} });
    const wrapper = await mountDialog({ kind: 'shopify', source: null });
    await submit(wrapper);
    expect(aiAgentAPI.addImport).toHaveBeenCalledWith({
      kind: 'shopify',
      url: undefined,
      settings: undefined,
    });
  });

  it('asks for the store address before signing in to Shopify', async () => {
    aiAgentAPI.apps.mockResolvedValue({
      data: { apps: [{ provider: 'shopify', status: 'not_connected' }] },
    });
    aiAgentAPI.connectApp.mockResolvedValue({
      data: { authorize_url: 'https://acme.myshopify.com/auth' },
    });
    const wrapper = await mountDialog({ kind: 'shopify', source: null });
    await wrapper.find('input').setValue(' acme.myshopify.com ');
    await submit(wrapper);
    expect(aiAgentAPI.connectApp).toHaveBeenCalledWith('shopify', {
      shop: 'acme.myshopify.com',
    });
    expect(assign).toHaveBeenCalled();
    // Set before leaving, so the return to the Data page passes the import on to Content.
    expect(sessionStorage.getItem('magpie.importSignIn')).toBe('shopify');
  });

  it('falls back to sign-in when Intercom says it is not signed in', async () => {
    aiAgentAPI.addImport.mockRejectedValue({
      response: { status: 422, data: { error: 'Sign in to Intercom first.' } },
    });
    const wrapper = await mountDialog({ kind: 'intercom', source: null });
    await submit(wrapper);
    expect(wrapper.text()).toContain('Sign in to Intercom');
    expect(wrapper.emitted('saved')).toBeUndefined();
  });

  it('shows another error under the form', async () => {
    aiAgentAPI.addImport.mockRejectedValue({
      response: {
        status: 422,
        data: { error: 'That address is not a help center.' },
      },
    });
    const wrapper = await mountDialog({ kind: 'zendesk', source: null });
    await wrapper.find('input[type="url"]').setValue('https://x.com');
    await submit(wrapper);
    expect(wrapper.text()).toContain('That address is not a help center.');
  });
});
