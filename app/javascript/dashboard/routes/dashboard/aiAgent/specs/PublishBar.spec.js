import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PublishBar from '../components/PublishBar.vue';

withFullI18n();

describe('PublishBar', () => {
  it('stays hidden when everything is live', () => {
    const wrapper = mount(PublishBar, {
      props: { unpublished: false, failingTests: 0 },
    });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('publishes when asked', async () => {
    const wrapper = mount(PublishBar, {
      props: { unpublished: true, failingTests: 0 },
    });
    expect(wrapper.text()).toContain("Your behavior changes aren't live yet.");
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('publish')).toHaveLength(1);
  });

  it('warns before publishing with a failing test', () => {
    const wrapper = mount(PublishBar, {
      props: { unpublished: true, failingTests: 1 },
    });
    expect(wrapper.find('button').text()).toBe('Publish anyway');
    expect(wrapper.text()).toContain('1 test is failing.');
  });
});
