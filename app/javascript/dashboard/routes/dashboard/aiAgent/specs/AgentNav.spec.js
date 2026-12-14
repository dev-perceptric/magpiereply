import { mount, RouterLinkStub } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import AgentNav from '../components/AgentNav.vue';

withFullI18n();

const mountNav = badges =>
  mount(AgentNav, {
    props: { badges },
    global: { stubs: { RouterLink: RouterLinkStub } },
  });

describe('AgentNav', () => {
  it('links to the six AI Agent pages in order', () => {
    const links = mountNav({}).findAllComponents(RouterLinkStub);
    expect(links.map(link => link.text())).toEqual([
      'Overview',
      'Knowledge',
      'Behavior',
      'Tests',
      'Channels',
      'Performance',
    ]);
    expect(links.map(link => link.props('to').name)).toEqual([
      'ai_agent_overview',
      'ai_agent_knowledge',
      'ai_agent_behavior',
      'ai_agent_tests',
      'ai_agent_channels',
      'ai_agent_performance',
    ]);
  });

  it('names what a badge counts', () => {
    const wrapper = mountNav({ tests: 1 });
    const badge = wrapper.find('[aria-label="1 failing test"]');
    expect(badge.exists()).toBe(true);
    expect(badge.text()).toBe('1');
  });

  it('shows no badge for a count of zero', () => {
    expect(mountNav({ tests: 0 }).find('span[aria-label]').exists()).toBe(
      false
    );
  });
});
