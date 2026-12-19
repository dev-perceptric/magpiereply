import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PublishDialog from '../components/PublishDialog.vue';

withFullI18n();

const mountDialog = () => {
  const wrapper = mount(PublishDialog, {
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  wrapper.vm.open();
  return wrapper;
};

describe('PublishDialog', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('emits the note and counts characters', async () => {
    const wrapper = mountDialog();
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Publish changes');
    expect(wrapper.text()).toContain(
      'Customers get the new version right away.'
    );
    expect(wrapper.text()).toContain('What changed? (optional)');
    expect(wrapper.text()).toContain('0 / 300');

    const field = wrapper.find('textarea');
    expect(field.attributes('maxlength')).toBe('300');
    await field.setValue('New return policy');
    expect(wrapper.text()).toContain('17 / 300');

    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('publish')).toEqual([['New return policy']]);
    wrapper.unmount();
  });

  it('carries icons on the label and the Publish button', async () => {
    const wrapper = mountDialog();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.i-lucide-pencil-line').exists()).toBe(true);
    expect(wrapper.find('.i-lucide-rocket').exists()).toBe(true);
    wrapper.unmount();
  });
});
