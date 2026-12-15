import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import Recommendations from '../components/Recommendations.vue';

withFullI18n();

const gap = n => ({
  id: n,
  question: `Question ${n}`,
  answer: n % 2 ? `Answer ${n}` : null,
});
const gaps = count => Array.from({ length: count }, (_, i) => gap(i + 1));
const mountWith = list => mount(Recommendations, { props: { gaps: list } });
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(b => b.text() === text);

describe('Recommendations', () => {
  it('shows the count, the question and the teammate answer', () => {
    const wrapper = mountWith(gaps(2));
    expect(wrapper.text()).toContain('Recommendations (2)');
    expect(wrapper.text()).toContain('Question 1');
    expect(wrapper.text()).toContain('Answer 1');
    expect(wrapper.text()).toContain('No reply from your team yet');
  });

  it('shows five, then all after Show all', async () => {
    const wrapper = mountWith(gaps(7));
    expect(wrapper.findAll('li')).toHaveLength(5);
    await buttonByText(wrapper, 'Show all').trigger('click');
    expect(wrapper.findAll('li')).toHaveLength(7);
    expect(buttonByText(wrapper, 'Show all')).toBeUndefined();
  });

  it('emits add and dismiss with the gap', async () => {
    const wrapper = mountWith(gaps(1));
    await buttonByText(wrapper, 'Add as snippet').trigger('click');
    await buttonByText(wrapper, 'Dismiss').trigger('click');
    expect(wrapper.emitted('add')[0]).toEqual([gap(1)]);
    expect(wrapper.emitted('dismiss')[0]).toEqual([gap(1)]);
  });
});
