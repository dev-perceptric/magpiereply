import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import mcpConnectionsAPI from 'dashboard/api/mcpConnections';
import ConnectedAiApps from './ConnectedAiApps.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/mcpConnections', () => ({
  default: { get: vi.fn(), delete: vi.fn() },
}));

const CLAUDE = {
  id: 7,
  name: 'Claude Code',
  host: 'claude.ai',
  connected_at: '2026-12-20T10:00:00.000Z',
};
const CURSOR = { ...CLAUDE, id: 8, name: 'Cursor', host: 'cursor.com' };

let wrapper;
const mountSection = async data => {
  if (data) mcpConnectionsAPI.get.mockResolvedValue({ data });
  wrapper = mount(ConnectedAiApps, {
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
};
const mountWith = connections =>
  mountSection({
    enabled: true,
    url: 'https://agent.example.com/mcp',
    connections,
  });
const rows = () => wrapper.findAll('li');
const askToDisconnect = async row => {
  await row.find('button').trigger('click');
};
const confirm = async () => {
  await wrapper.find('dialog form').trigger('submit');
  await flushPromises();
};

describe('ConnectedAiApps', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });
  afterEach(() => wrapper?.unmount());

  it('shows each app with its host and when it was connected', async () => {
    await mountWith([CLAUDE, CURSOR]);

    expect(wrapper.text()).toContain('Connected AI apps');
    expect(rows()).toHaveLength(2);
    expect(rows()[0].text()).toContain('Claude Code');
    expect(rows()[0].text()).toContain('claude.ai');
    expect(rows()[0].text()).toContain('Connected Dec 20, 2026');
    expect(rows()[1].text()).toContain('cursor.com');
  });

  it('asks before it disconnects', async () => {
    mcpConnectionsAPI.delete.mockResolvedValue({});
    await mountWith([CLAUDE, CURSOR]);

    await askToDisconnect(rows()[1]);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(wrapper.find('dialog').text()).toContain('Disconnect Cursor?');
    expect(wrapper.find('dialog').text()).toContain(
      'Keys you gave it keep working until you revoke them.'
    );
    expect(mcpConnectionsAPI.delete).not.toHaveBeenCalled();

    await confirm();
    expect(mcpConnectionsAPI.delete).toHaveBeenCalledWith(8);
    expect(rows()).toHaveLength(1);
    expect(rows()[0].text()).toContain('Claude Code');
    expect(useAlert).toHaveBeenCalledWith('Cursor is disconnected');
  });

  it('keeps the app and says so when disconnecting fails', async () => {
    mcpConnectionsAPI.delete.mockRejectedValue(new Error('offline'));
    await mountWith([CLAUDE]);

    await askToDisconnect(rows()[0]);
    await confirm();

    expect(rows()).toHaveLength(1);
    expect(useAlert).toHaveBeenCalledWith(
      "We couldn't disconnect this app. Please try again."
    );
  });

  it('drops an app that was already disconnected somewhere else', async () => {
    mcpConnectionsAPI.delete.mockRejectedValue({ response: { status: 404 } });
    await mountWith([CLAUDE, CURSOR]);

    await askToDisconnect(rows()[0]);
    await confirm();

    expect(rows()).toHaveLength(1);
    expect(rows()[0].text()).toContain('Cursor');
    expect(useAlert).toHaveBeenCalledWith('Claude Code is disconnected');
  });

  it('says when no app is connected', async () => {
    await mountWith([]);

    expect(rows()).toHaveLength(0);
    expect(wrapper.text()).toContain('No AI apps connected');
  });

  it('is hidden while signing in from AI apps is off', async () => {
    await mountSection({ enabled: false, url: null, connections: [] });

    expect(wrapper.text()).toBe('');
    expect(useAlert).not.toHaveBeenCalled();
  });

  it('says when the apps cannot be loaded', async () => {
    mcpConnectionsAPI.get.mockRejectedValue(new Error('offline'));
    await mountSection();

    expect(useAlert).toHaveBeenCalledWith(
      "We couldn't load your connected AI apps. Please try again."
    );
    expect(wrapper.text()).toBe('');
  });
});
