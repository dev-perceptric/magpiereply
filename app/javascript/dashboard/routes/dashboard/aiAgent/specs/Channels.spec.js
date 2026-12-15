import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Channels from '../pages/Channels.vue';

withFullI18n();

vi.mock('dashboard/composables/store');
vi.mock('dashboard/api/aiAgent', () => ({
  default: { updateInbox: vi.fn() },
}));

const mountPage = async () => {
  useMapGetter.mockReturnValue(
    ref([
      {
        id: 1,
        name: 'Website chat',
        channel_type: 'Channel::WebWidget',
        web_widget_script: '<script>site</script>',
      },
      { id: 2, name: 'Support email', channel_type: 'Channel::Email' },
    ])
  );
  const reload = vi.fn();
  const wrapper = mount(Channels, {
    global: {
      stubs: { 'router-link': { template: '<a><slot /></a>' } },
      provide: {
        aiAgent: {
          agent: ref({
            connected: true,
            inboxes: [{ inbox_id: 1, mode: 'draft', audience: 'everyone' }],
          }),
          reload,
        },
      },
    },
  });
  await flushPromises();
  return { wrapper, reload };
};

const row = (wrapper, name) =>
  wrapper.findAll('li').find(item => item.text().includes(name));
const pressed = item => item.find('button[aria-pressed="true"]').text();
const choose = (item, label) =>
  item
    .findAll('button')
    .find(button => button.text() === label)
    .trigger('click');

describe('Channels page', () => {
  it('lists every inbox with its mode', async () => {
    const { wrapper } = await mountPage();
    expect(pressed(row(wrapper, 'Website chat'))).toBe('Draft');
    expect(pressed(row(wrapper, 'Support email'))).toBe('Off');
  });

  it('sets a mode', async () => {
    aiAgentAPI.updateInbox.mockResolvedValue({
      data: { inbox_id: 2, mode: 'draft' },
    });
    const { wrapper, reload } = await mountPage();
    await choose(row(wrapper, 'Support email'), 'Draft');
    await flushPromises();
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(2, { mode: 'draft' });
    expect(pressed(row(wrapper, 'Support email'))).toBe('Draft');
    expect(reload).toHaveBeenCalled();
  });

  it('keeps the old mode when auto is refused', async () => {
    aiAgentAPI.updateInbox.mockRejectedValue({
      response: {
        status: 422,
        data: {
          error:
            'Auto unlocks after a replay test of at least 10 replies your team sent.',
        },
      },
    });
    const { wrapper } = await mountPage();
    await choose(row(wrapper, 'Website chat'), 'Auto');
    await flushPromises();
    const website = row(wrapper, 'Website chat');
    expect(pressed(website)).toBe('Draft');
    expect(website.find('[role="alert"]').text()).toBe(
      'Auto unlocks after a replay test of at least 10 replies your team sent.'
    );
  });

  it('shows the audience for each channel', async () => {
    const { wrapper } = await mountPage();
    expect(row(wrapper, 'Website chat').find('select').element.value).toBe(
      'everyone'
    );
  });

  it('changing the audience calls updateInbox with only the audience', async () => {
    aiAgentAPI.updateInbox.mockResolvedValue({
      data: { inbox_id: 1, mode: 'draft', audience: 'signed_in' },
    });
    const { wrapper, reload } = await mountPage();
    await row(wrapper, 'Website chat').find('select').setValue('signed_in');
    await flushPromises();
    expect(aiAgentAPI.updateInbox).toHaveBeenCalledWith(1, {
      audience: 'signed_in',
    });
    const website = row(wrapper, 'Website chat');
    expect(website.find('select').element.value).toBe('signed_in');
    expect(website.text()).toContain(
      'Customers count as signed in when your site sends their identity.'
    );
    expect(reload).toHaveBeenCalled();
  });

  it('disables the audience while the mode is Off', async () => {
    const { wrapper } = await mountPage();
    expect(row(wrapper, 'Support email').find('select').element.disabled).toBe(
      true
    );
    expect(row(wrapper, 'Website chat').find('select').element.disabled).toBe(
      false
    );
  });

  it('shows install code for website inboxes only', async () => {
    const { wrapper } = await mountPage();
    expect(row(wrapper, 'Website chat').text()).toContain(
      'Install on your site'
    );
    expect(row(wrapper, 'Support email').text()).not.toContain(
      'Install on your site'
    );
  });
});
