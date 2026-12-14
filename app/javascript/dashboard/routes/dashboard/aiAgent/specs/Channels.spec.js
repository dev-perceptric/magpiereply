import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Channels from '../pages/Channels.vue';

withFullI18n();

vi.mock('dashboard/composables/store');
vi.mock('dashboard/api/aiAgent', () => ({
  default: { updateInboxMode: vi.fn() },
}));

const mountPage = async () => {
  useMapGetter.mockReturnValue(
    ref([
      { id: 1, name: 'Website chat', channel_type: 'Channel::WebWidget' },
      { id: 2, name: 'Support email', channel_type: 'Channel::Email' },
    ])
  );
  const reload = vi.fn();
  const wrapper = mount(Channels, {
    global: {
      provide: {
        aiAgent: {
          agent: ref({
            connected: true,
            inboxes: [{ inbox_id: 1, mode: 'draft' }],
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
    aiAgentAPI.updateInboxMode.mockResolvedValue({
      data: { inbox_id: 2, mode: 'draft' },
    });
    const { wrapper, reload } = await mountPage();
    await choose(row(wrapper, 'Support email'), 'Draft');
    await flushPromises();
    expect(aiAgentAPI.updateInboxMode).toHaveBeenCalledWith(2, 'draft');
    expect(pressed(row(wrapper, 'Support email'))).toBe('Draft');
    expect(reload).toHaveBeenCalled();
  });

  it('keeps the old mode when auto is refused', async () => {
    aiAgentAPI.updateInboxMode.mockRejectedValue({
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
});
