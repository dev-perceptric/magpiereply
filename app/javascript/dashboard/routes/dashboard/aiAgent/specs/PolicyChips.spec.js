import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import PolicyChips from '../components/PolicyChips.vue';

withFullI18n();

const show = item => mount(PolicyChips, { props: { item } });
const on = w => w.findAll('[data-test="weight-bar-on"]').length;

describe('PolicyChips', () => {
  it('shows bars for the weight', () => {
    expect(on(show({ weight: 'low' }))).toBe(1);
    expect(on(show({ weight: 'medium' }))).toBe(2);
    expect(on(show({ weight: 'high' }))).toBe(3);
    expect(on(show({}))).toBe(2);
  });

  it('hides chips whose count is 0', () => {
    const w = show({ weight: 'medium' });
    expect(w.find('.i-lucide-link-2').exists()).toBe(false);
    expect(w.find('.i-lucide-eye').exists()).toBe(false);
    expect(w.find('.i-lucide-quote').exists()).toBe(false);
    expect(w.find('.i-lucide-tag').exists()).toBe(false);
  });

  it('shows counts and labels', () => {
    const w = show({
      links: [{}, {}],
      observation_ids: ['a'],
      saved_reply_ids: ['b', 'c', 'd'],
      labels: ['refund', 'vip'],
    });
    expect(
      w.find('.i-lucide-link-2').element.parentElement.textContent
    ).toContain('2');
    expect(w.find('.i-lucide-eye').element.parentElement.textContent).toContain(
      '1'
    );
    expect(
      w.find('.i-lucide-quote').element.parentElement.textContent
    ).toContain('3');
    expect(w.findAll('.i-lucide-tag')).toHaveLength(2);
    expect(w.text()).toContain('refund');
  });

  it('names one and many in the chip titles', () => {
    const one = show({
      links: [{}],
      observation_ids: ['a'],
      saved_reply_ids: ['b'],
    });
    expect(one.find('[title="1 link"]').exists()).toBe(true);
    expect(one.find('[title="1 observation"]').exists()).toBe(true);
    expect(one.find('[title="1 saved reply"]').exists()).toBe(true);
    const two = show({ links: [{}, {}] });
    expect(two.find('[title="2 links"]').exists()).toBe(true);
  });

  it('shows effort and check chips only when switched on', () => {
    const off = show({});
    expect(off.find('.i-lucide-gauge').exists()).toBe(false);
    expect(off.find('.i-lucide-shield-check').exists()).toBe(false);
    const lit = show({ raise_effort: true, review_tools: true });
    expect(lit.find('.i-lucide-gauge').exists()).toBe(true);
    expect(lit.find('.i-lucide-shield-check').exists()).toBe(true);
    expect(lit.find('[title="Raises effort"]').exists()).toBe(true);
    expect(lit.find('[title="Checks tools twice"]').exists()).toBe(true);
  });
});
