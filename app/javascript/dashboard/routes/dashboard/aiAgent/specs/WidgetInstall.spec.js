import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import WidgetInstall from '../components/WidgetInstall.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('shared/helpers/clipboard', () => ({
  copyTextToClipboard: vi.fn(),
}));

const SCRIPT = '<script>window.chatwootSettings = {};</script>';
const mountIt = () =>
  mount(WidgetInstall, {
    props: { inbox: { id: 1, web_widget_script: SCRIPT } },
  });

describe('WidgetInstall', () => {
  it('is collapsed until opened', async () => {
    const wrapper = mountIt();
    expect(wrapper.find('pre').exists()).toBe(false);
    await wrapper.find('button[aria-expanded]').trigger('click');
    expect(wrapper.find('pre').text()).toBe(SCRIPT);
  });

  it('copies the code and says so', async () => {
    const wrapper = mountIt();
    await wrapper.find('button[aria-expanded]').trigger('click');
    const copy = wrapper
      .findAll('button')
      .find(button => button.text() === 'Copy code');
    await copy.trigger('click');
    await flushPromises();
    expect(copyTextToClipboard).toHaveBeenCalledWith(SCRIPT);
    expect(useAlert).toHaveBeenCalledWith('Code copied');
  });
});
