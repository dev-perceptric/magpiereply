import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import SetupCard from '../components/SetupCard.vue';

withFullI18n();

const KEYS = ['channel_on', 'content', 'tone', 'preview', 'widget'];
const stepsDone = count =>
  KEYS.map((key, index) => ({ key, done: index < count }));

const page = { template: '<div />' };
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: page },
    { path: '/get-started', name: 'ai_agent_get_started', component: page },
  ],
});

const mountCard = steps =>
  mount(SetupCard, { props: { steps }, global: { plugins: [router] } });

describe('SetupCard', () => {
  it('shows done count and the next step', () => {
    const wrapper = mountCard(stepsDone(2));
    expect(wrapper.text()).toContain('2/5');
    expect(wrapper.text()).toContain('Next: Set name and tone');
  });

  it('gives the next step and the Continue button an icon', () => {
    const wrapper = mountCard(stepsDone(2));
    expect(wrapper.find('.i-lucide-palette').exists()).toBe(true);
    expect(wrapper.find('button .i-lucide-arrow-right').exists()).toBe(true);
  });

  it('hides when all five are done', () => {
    expect(mountCard(stepsDone(5)).find('div').exists()).toBe(false);
  });

  it('Continue goes to Get started', async () => {
    await router.push('/');
    const wrapper = mountCard(stepsDone(1));
    await wrapper.find('button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ai_agent_get_started');
  });
});
