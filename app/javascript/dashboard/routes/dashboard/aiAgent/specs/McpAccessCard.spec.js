import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import aiAgentAPI from 'dashboard/api/aiAgent';
import McpAccessCard from '../components/McpAccessCard.vue';

withFullI18n();

vi.mock('shared/helpers/clipboard', () => ({ copyTextToClipboard: vi.fn() }));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { mcpKeys: vi.fn(), createMcpKey: vi.fn(), revokeMcpKey: vi.fn() },
}));

const KEY = {
  id: 1,
  name: 'Claude on my laptop',
  created_at: '2026-12-20T10:00:00.000Z',
  last_used_at: null,
  access: 'suggest',
  created_by: 'Priya Shah',
  expires_at: '2099-03-20T10:00:00.000Z',
};
const SECRET = 'mgp_mcp_test-secret';
const URL = 'https://agent.example.com/mcp';

let wrapper;
const mountCard = async () => {
  wrapper = mount(McpAccessCard, {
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
const mountWithKeys = async keys => {
  aiAgentAPI.mcpKeys.mockResolvedValue({ data: { keys } });
  await mountCard();
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const rows = () => wrapper.findAll('[data-test="mcp-key"]');
const createKey = async name => {
  await button('Create key').trigger('click');
  await wrapper.find('[data-test="mcp-name"] input').setValue(name);
  await wrapper.find('[data-test="mcp-name"]').trigger('submit');
  await flushPromises();
};

describe('McpAccessCard', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });
  afterEach(() => wrapper?.unmount());

  it('lists the keys with when each was made and used', async () => {
    await mountWithKeys([
      KEY,
      { ...KEY, id: 2, name: 'Codex', last_used_at: '2026-12-21T10:00:00Z' },
    ]);
    expect(rows()[0].text()).toContain('Claude on my laptop');
    expect(rows()[0].text()).toContain('Created Dec 20, 2026 by Priya Shah');
    expect(rows()[0].text()).toContain('Read and suggest changes');
    expect(rows()[0].text()).toContain('Ends Mar 20, 2099');
    expect(rows()[0].text()).toContain('Never used');
    expect(rows()[1].text()).toContain('Last used Dec 21, 2026');
  });

  it('creates a key and shows it once', async () => {
    await mountWithKeys([]);
    aiAgentAPI.createMcpKey.mockResolvedValue({
      data: { key: KEY, secret: SECRET, url: URL },
    });
    await createKey(' Claude on my laptop ');
    expect(aiAgentAPI.createMcpKey).toHaveBeenCalledWith({
      name: 'Claude on my laptop',
      days: 90,
      access: 'suggest',
    });
    expect(wrapper.text()).toContain('Treat the key like a password.');
    expect(wrapper.text()).toContain(SECRET);
    expect(wrapper.text()).toContain(URL);
    expect(wrapper.text()).toContain("Copy it now. You won't see it again.");
    expect(rows()).toHaveLength(1);

    await button('Copy key').trigger('click');
    await button('Copy address').trigger('click');
    expect(copyTextToClipboard.mock.calls).toEqual([[SECRET], [URL]]);

    await button('Done').trigger('click');
    expect(wrapper.html()).not.toContain(SECRET);
    expect(rows()).toHaveLength(1);
  });

  it('says when a key has ended', async () => {
    await mountWithKeys([{ ...KEY, expires_at: '2026-12-21T10:00:00Z' }]);
    expect(rows()[0].text()).toContain(
      'Ended Dec 21, 2026. Revoke it and make a new one.'
    );
  });

  it('makes a shorter, read-only key', async () => {
    await mountWithKeys([]);
    aiAgentAPI.createMcpKey.mockResolvedValue({
      data: { key: KEY, secret: SECRET, url: URL },
    });
    await button('Create key').trigger('click');
    await wrapper.find('[data-test="mcp-name"] input').setValue('Reports');
    const [access, days] = wrapper.findAllComponents({ name: 'MenuSelect' });
    access.vm.$emit('update:modelValue', 'read');
    days.vm.$emit('update:modelValue', 30);
    await wrapper.find('[data-test="mcp-name"]').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.createMcpKey).toHaveBeenCalledWith({
      name: 'Reports',
      days: 30,
      access: 'read',
    });
  });

  it('needs a name of 60 characters at most', async () => {
    await mountWithKeys([]);
    await createKey('  ');
    expect(aiAgentAPI.createMcpKey).not.toHaveBeenCalled();
    await wrapper.find('[data-test="mcp-name"] input').setValue('a'.repeat(61));
    expect(button('Create key').element.disabled).toBe(true);
  });

  it('revokes a key, after asking', async () => {
    await mountWithKeys([KEY]);
    aiAgentAPI.revokeMcpKey.mockResolvedValue({});
    await button('Revoke').trigger('click');
    expect(aiAgentAPI.revokeMcpKey).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Revoke this key?');
    await wrapper.find('dialog form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.revokeMcpKey).toHaveBeenCalledWith(1);
    expect(rows()).toHaveLength(0);
  });

  it('shows the sentence when the key limit is reached', async () => {
    const sentence = 'You can have 5 keys. Revoke one to make another.';
    await mountWithKeys([KEY]);
    aiAgentAPI.createMcpKey.mockRejectedValue({
      response: { status: 409, data: { error: sentence } },
    });
    await createKey('Sixth');
    expect(wrapper.find('[role="alert"]').text()).toBe(sentence);
  });

  it('says when the keys cannot be read', async () => {
    aiAgentAPI.mcpKeys.mockRejectedValue(new Error('offline'));
    await mountCard();
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Something went wrong. Try again in a moment.'
    );
  });
});
