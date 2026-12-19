import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import ItemStats from '../components/ItemStats.vue';
import { statText } from './statText';

withFullI18n();

describe('ItemStats', () => {
  it('shows -- for an item with no uses', () => {
    const wrapper = mount(ItemStats, {
      props: {
        stat: { used: 0, solved: null, handed_off: null },
        layout: 'line',
      },
    });
    expect(statText(wrapper)).toBe('Used 0 · Solved -- · Handed off --');
    expect(statText(wrapper)).not.toContain('NaN');
  });

  it('shows -- everywhere when the stat is missing', () => {
    const wrapper = mount(ItemStats, { props: { layout: 'line' } });
    expect(statText(wrapper)).toBe('Used -- · Solved -- · Handed off --');
  });

  it('shows whole percentages', () => {
    const wrapper = mount(ItemStats, {
      props: { stat: { used: 12, solved: 66.6, handed_off: 25 } },
    });
    expect(statText(wrapper)).toBe('Used 12 · Solved 67% · Handed off 25%');
  });

  it('puts an icon on every part and explains the window', () => {
    const wrapper = mount(ItemStats, {
      props: { stat: { used: 1, solved: 50, handed_off: 0 } },
    });
    ['message-circle', 'circle-check', 'user'].forEach(name => {
      expect(
        wrapper.find(`.i-lucide-${name}.size-3`).attributes()
      ).toMatchObject({ 'aria-hidden': 'true' });
    });
    const line = wrapper.find('[data-test="item-stats"]');
    expect(line.attributes('title')).toBe('Last 28 days');
    expect(line.attributes('aria-label')).toBeUndefined();
    expect(line.find('.sr-only').text()).toBe('Last 28 days');
  });

  it('cells layout renders three cells', () => {
    const wrapper = mount(
      {
        components: { ItemStats },
        props: ['stat'],
        template:
          '<table><tbody><tr><ItemStats :stat="stat" layout="cells" /></tr></tbody></table>',
      },
      { props: { stat: { used: 4, solved: 50, handed_off: null } } }
    );
    const cells = wrapper.findAll('td');
    expect(cells).toHaveLength(3);
    expect(cells.map(c => c.text())).toEqual([
      'Used 4',
      'Solved 50%',
      'Handed off --',
    ]);
    expect(cells[0].find('.i-lucide-message-circle').exists()).toBe(true);
    expect(cells[0].attributes('title')).toBe('Last 28 days');
  });
});
