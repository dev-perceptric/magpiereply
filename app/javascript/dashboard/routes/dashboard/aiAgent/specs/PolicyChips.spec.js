import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PolicyChips from '../components/PolicyChips.vue';

withFullI18n();

const show = item => mount(PolicyChips, { props: { item } });

describe('PolicyChips', () => {
  it('names the weight only when it is not the default', () => {
    expect(show({ weight: 'high' }).text()).toBe('High priority');
    expect(show({ weight: 'low' }).text()).toBe('Low priority');
    expect(show({ weight: 'medium' }).text()).toBe('');
    expect(show({}).text()).toBe('');
  });

  it('renders nothing when there is nothing to say', () => {
    expect(show({ links: [], observation_ids: [] }).find('div').exists()).toBe(
      false
    );
  });

  it('says counts in words, one and many', () => {
    const one = show({
      links: ['a'],
      observation_ids: ['o1'],
      saved_reply_ids: ['s1'],
    });
    expect(one.text()).toBe('1 link · 1 observation · 1 saved reply');
    const two = show({ links: ['a', 'b'], observation_ids: ['o1', 'o2'] });
    expect(two.text()).toBe('2 links · 2 observations');
  });

  it('adds effort and check only when switched on', () => {
    expect(show({ raise_effort: false, review_tools: false }).text()).toBe('');
    expect(show({ raise_effort: true, review_tools: true }).text()).toBe(
      'Raises effort · Checks tools twice'
    );
  });

  it('shows labels as small tags', () => {
    const w = show({ labels: ['refund', 'vip'] });
    expect(w.findAll('span.rounded-md').map(s => s.text())).toEqual([
      'refund',
      'vip',
    ]);
  });
});
