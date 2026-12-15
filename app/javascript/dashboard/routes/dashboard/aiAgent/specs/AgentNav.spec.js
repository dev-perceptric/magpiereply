import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils';
import {
  createRouter,
  createMemoryHistory,
  routeLocationKey,
} from 'vue-router';
import { withFullI18n } from 'test-i18n';
import AgentNav from '../components/AgentNav.vue';

withFullI18n();

const mountNav = (badges, unpublishedSections = []) =>
  mount(AgentNav, {
    props: { badges, unpublishedSections },
    global: {
      stubs: { RouterLink: RouterLinkStub },
      provide: { [routeLocationKey]: { name: 'ai_agent_overview' } },
    },
  });

describe('AgentNav', () => {
  it('links to every AI Agent page in order', () => {
    const links = mountNav({}).findAllComponents(RouterLinkStub);
    expect(links.map(link => link.props('to').name)).toEqual([
      'ai_agent_overview',
      'ai_agent_content',
      'ai_agent_data',
      'ai_agent_guidance',
      'ai_agent_attributes',
      'ai_agent_escalation',
      'ai_agent_procedures',
      'ai_agent_tests',
      'ai_agent_channels',
      'ai_agent_performance',
    ]);
  });

  it('shows the Train group with six links in order', () => {
    const wrapper = mountNav({});
    const headings = wrapper.findAll('h3').map(heading => heading.text());
    expect(headings).toEqual(['Train', 'Test', 'Deploy', 'Analyze']);
    const trainLinks = wrapper
      .findAll('ul')[1]
      .findAllComponents(RouterLinkStub);
    expect(trainLinks.map(link => link.text())).toEqual([
      'Content',
      'Data',
      'Guidance',
      'Attributes',
      'Escalation',
      'Procedures',
    ]);
  });

  it('hides the group headings below the lg breakpoint', () => {
    const heading = mountNav({}).find('h3');
    expect(heading.classes()).toEqual(
      expect.arrayContaining(['hidden', 'lg:block'])
    );
  });

  it('marks unpublished Train pages', () => {
    const wrapper = mountNav({}, ['guidance']);
    const links = wrapper.findAllComponents(RouterLinkStub);
    const byName = name => links.find(link => link.props('to').name === name);
    expect(byName('ai_agent_guidance').attributes('aria-label')).toContain(
      'Not published'
    );
    expect(byName('ai_agent_data').attributes('aria-label')).toBeUndefined();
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

  it('marks only the page you are on, never Overview as well', async () => {
    const page = { template: '<div />' };
    const names = [
      ['', 'ai_agent_overview'],
      ['content', 'ai_agent_content'],
      ['data', 'ai_agent_data'],
      ['guidance', 'ai_agent_guidance'],
      ['attributes', 'ai_agent_attributes'],
      ['escalation', 'ai_agent_escalation'],
      ['procedures', 'ai_agent_procedures'],
      ['tests', 'ai_agent_tests'],
      ['channels', 'ai_agent_channels'],
      ['performance', 'ai_agent_performance'],
      ['traces', 'ai_agent_traces'],
      ['procedures/:procedureId', 'ai_agent_procedure'],
    ];
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/ai-agent',
          component: { template: '<router-view />' },
          children: names.map(([path, name]) => ({
            path,
            name,
            component: page,
          })),
        },
      ],
    });
    router.push('/ai-agent/channels');
    await router.isReady();
    const wrapper = mount(AgentNav, { global: { plugins: [router] } });
    await flushPromises();
    const marked = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'))
      .map(link => link.text());
    expect(marked).toEqual(['Channels']);

    await router.push('/ai-agent/traces');
    await flushPromises();
    const onTraces = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'));
    expect(onTraces.map(link => link.text())).toEqual(['Performance']);
    expect(onTraces[0].attributes('aria-current')).toBe('page');

    await router.push('/ai-agent/procedures/abc');
    await flushPromises();
    const onProcedure = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'))
      .map(link => link.text());
    expect(onProcedure).toEqual(['Procedures']);
  });
});
