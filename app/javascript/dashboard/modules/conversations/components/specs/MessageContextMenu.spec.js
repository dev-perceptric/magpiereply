import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import MessageContextMenu from '../MessageContextMenu.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { reportWrongAnswer: vi.fn() },
}));
vi.mock('dashboard/composables', () => ({
  useAlert: vi.fn(),
  useTrack: vi.fn(),
}));

const mountMenu = enabledOptions =>
  mount(MessageContextMenu, {
    props: {
      message: { id: 1, content: 'Hello', conversation_id: 2 },
      isOpen: true,
      enabledOptions,
      contextMenuPosition: { x: 10, y: 20 },
      hideButton: true,
    },
    global: {
      mocks: {
        $store: {
          getters: {
            'accounts/getAccount': () => ({}),
            getCurrentAccountId: 1,
            getUISettings: {},
          },
        },
      },
      stubs: {
        ContextMenu: { template: '<div><slot /></div>' },
        AddCannedModal: true,
        NextButton: true,
        FluentIcon: true,
      },
    },
  });

const menuItem = (wrapper, label) =>
  wrapper.findAll('.menu').find(item => item.text() === label);

describe('MessageContextMenu', () => {
  it('offers forward email first and emits it on click', async () => {
    const wrapper = mountMenu({ forwardEmail: true, copy: true });
    const labels = wrapper.findAll('.menu').map(item => item.text());

    expect(labels.slice(0, 2)).toEqual(['Forward email', 'Copy']);

    await menuItem(wrapper, 'Forward email').trigger('click');

    expect(wrapper.emitted('forwardEmail')).toHaveLength(1);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('hides forward email when it is not enabled', () => {
    const wrapper = mountMenu({ copy: true });

    expect(menuItem(wrapper, 'Forward email')).toBeUndefined();
    expect(menuItem(wrapper, 'Copy')).toBeDefined();
  });

  it('marks an answer wrong in one click, and says why when it cannot', async () => {
    aiAgentAPI.reportWrongAnswer.mockResolvedValue({});
    const wrapper = mountMenu({ wrongAnswer: true });
    await menuItem(wrapper, 'Wrong answer').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.reportWrongAnswer).toHaveBeenCalledWith(2, 1);
    expect(useAlert).toHaveBeenLastCalledWith(
      expect.stringContaining('Answers page')
    );

    aiAgentAPI.reportWrongAnswer.mockRejectedValue({
      response: { data: { error: 'Not Magpie.' } },
    });
    await menuItem(wrapper, 'Wrong answer').trigger('click');
    await flushPromises();
    expect(useAlert).toHaveBeenLastCalledWith('Not Magpie.');
  });
});
