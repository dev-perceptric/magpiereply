import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PublishBar from '../components/PublishBar.vue';

withFullI18n();

const mountBar = props =>
  mount(PublishBar, {
    props,
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
});

describe('PublishBar', () => {
  it('stays hidden when everything is live', () => {
    const wrapper = mountBar({ sections: [], failingTests: 0 });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('publishes when asked', async () => {
    const wrapper = mountBar({ sections: ['guidance'], failingTests: 0 });
    expect(wrapper.text()).toContain("Changes in Guidance aren't live yet.");
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('publish')).toBeUndefined();
  });

  it('opens the dialog and publishes with the note', async () => {
    const wrapper = mountBar({ sections: ['guidance'], failingTests: 0 });
    await wrapper.find('button').trigger('click');
    await wrapper.find('textarea').setValue('Shorter replies');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('publish')).toEqual([['Shorter replies']]);
    wrapper.unmount();
  });

  it('opens the same dialog for Publish anyway', async () => {
    const wrapper = mountBar({ sections: ['guidance'], failingTests: 1 });
    await wrapper.find('button').trigger('click');
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    wrapper.unmount();
  });

  it('names the changed sections', () => {
    const wrapper = mountBar({
      sections: ['guidance', 'procedures'],
      failingTests: 0,
    });
    expect(wrapper.text()).toContain(
      "Changes in Guidance and Procedures aren't live yet."
    );
  });

  it('renders with an underscore locale tag such as pt_BR', () => {
    withFullI18n('pt_BR');
    try {
      const wrapper = mountBar({
        sections: ['guidance', 'procedures'],
        failingTests: 0,
      });
      expect(wrapper.find('button').exists()).toBe(true);
    } finally {
      withFullI18n();
    }
  });

  it('warns before publishing with a failing test', () => {
    const wrapper = mountBar({ sections: ['guidance'], failingTests: 1 });
    expect(wrapper.find('button').text()).toBe('Publish anyway');
    expect(wrapper.text()).toContain('1 test is failing.');
  });
});
