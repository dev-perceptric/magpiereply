import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import TrainItemList from '../components/TrainItemList.vue';

withFullI18n();

const mountList = props =>
  mount(TrainItemList, { props: { addLabel: 'Add', ...props } });

describe('TrainItemList', () => {
  it('labels the switch with the title by default', () => {
    const wrapper = mountList({
      items: [{ id: 'a', title: 'Refund', enabled: true }],
    });
    expect(wrapper.find('[role="switch"]').attributes('aria-label')).toBe(
      'Use "Refund"'
    );
  });

  it('labels the switch with the field named by itemLabelKey', () => {
    const wrapper = mountList({
      itemLabelKey: 'term',
      items: [{ id: 'a', term: 'SKU', enabled: true }],
    });
    expect(wrapper.find('[role="switch"]').attributes('aria-label')).toBe(
      'Use "SKU"'
    );
  });
});
