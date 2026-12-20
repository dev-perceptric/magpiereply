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

  it('builds the switch label with itemLabel when given', () => {
    const wrapper = mountList({
      itemLabel: item => item.text.slice(0, 3),
      items: [{ id: 'a', text: 'Hello there', enabled: true }],
    });
    expect(wrapper.find('[role="switch"]').attributes('aria-label')).toBe(
      'Use "Hel"'
    );
  });
});
