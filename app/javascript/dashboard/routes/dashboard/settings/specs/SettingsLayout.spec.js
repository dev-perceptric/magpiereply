import { mount } from '@vue/test-utils';
import SettingsLayout from '../SettingsLayout.vue';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';

const render = props =>
  mount(SettingsLayout, {
    props,
    slots: { body: '<ul />' },
    global: {
      stubs: { EmptyStateLayout: true, 'woot-loading-state': true },
    },
  });

describe('SettingsLayout', () => {
  it('shows the same empty screen as the rest of the app', () => {
    const wrapper = render({
      noRecordsFound: true,
      noRecordsFigure: 'stamp',
      noRecordsMessage: 'No labels yet',
      noRecordsDescription: 'Add one to group conversations.',
    });
    expect(wrapper.findComponent(EmptyStateLayout).props()).toMatchObject({
      figure: 'stamp',
      title: 'No labels yet',
      subtitle: 'Add one to group conversations.',
    });
    expect(wrapper.find('ul').exists()).toBe(false);
  });

  it('shows the list once there is something in it', () => {
    const wrapper = render({ noRecordsFigure: 'stamp' });
    expect(wrapper.findComponent(EmptyStateLayout).exists()).toBe(false);
    expect(wrapper.find('ul').exists()).toBe(true);
  });
});
