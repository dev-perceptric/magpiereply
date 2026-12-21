import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import WeeklyChart from '../components/WeeklyChart.vue';

withFullI18n();

const weeks = [
  { start: '2026-11-30', conversations: 200, solved_by_magpie: 120 },
  { start: '2026-12-07', conversations: 0, solved_by_magpie: 0 },
  { start: '2026-12-14', conversations: 50, solved_by_magpie: 40 },
];

describe('WeeklyChart', () => {
  it('describes every week for screen readers', () => {
    const svg = mount(WeeklyChart, { props: { weeks } }).find('svg');
    expect(svg.attributes('role')).toBe('img');
    const label = svg.attributes('aria-label');
    expect(label).toContain('Nov 30: 60%');
    expect(label).toContain('Dec 7: no chats');
    expect(label).toContain('Dec 14: 80%');
  });

  it('draws one bar per week with chats, and labels 50% and 100%', () => {
    const wrapper = mount(WeeklyChart, { props: { weeks } });
    expect(wrapper.findAll('rect.fill-n-teal-9')).toHaveLength(2);
    const ticks = wrapper.findAll('text').map(text => text.text());
    expect(ticks).toContain('50%');
    expect(ticks).toContain('100%');
  });
});
