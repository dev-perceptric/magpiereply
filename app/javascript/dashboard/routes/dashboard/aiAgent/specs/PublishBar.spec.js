import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PublishBar from '../components/PublishBar.vue';

withFullI18n();

describe('PublishBar', () => {
  it('stays hidden when everything is live', () => {
    const wrapper = mount(PublishBar, {
      props: { sections: [], failingTests: 0 },
    });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('publishes when asked', async () => {
    const wrapper = mount(PublishBar, {
      props: { sections: ['guidance'], failingTests: 0 },
    });
    expect(wrapper.text()).toContain("Changes in Guidance aren't live yet.");
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('publish')).toHaveLength(1);
  });

  it('names the changed sections', () => {
    const wrapper = mount(PublishBar, {
      props: { sections: ['guidance', 'procedures'], failingTests: 0 },
    });
    expect(wrapper.text()).toContain(
      "Changes in Guidance and Procedures aren't live yet."
    );
  });

  it('renders with an underscore locale tag such as pt_BR', () => {
    withFullI18n('pt_BR');
    try {
      const wrapper = mount(PublishBar, {
        props: { sections: ['guidance', 'procedures'], failingTests: 0 },
      });
      expect(wrapper.find('button').exists()).toBe(true);
    } finally {
      withFullI18n();
    }
  });

  it('warns before publishing with a failing test', () => {
    const wrapper = mount(PublishBar, {
      props: { sections: ['guidance'], failingTests: 1 },
    });
    expect(wrapper.find('button').text()).toBe('Publish anyway');
    expect(wrapper.text()).toContain('1 test is failing.');
  });
});
