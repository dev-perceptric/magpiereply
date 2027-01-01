import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils';
import {
  createRouter,
  createMemoryHistory,
  routeLocationKey,
} from 'vue-router';
import { withFullI18n } from 'test-i18n';
import AgentNav from '../components/AgentNav.vue';

withFullI18n();

const mountNav = (badges, unpublishedSections = [], extra = {}) =>
  mount(AgentNav, {
    props: { badges, unpublishedSections, ...extra },
    global: {
      stubs: { RouterLink: RouterLinkStub },
      provide: { [routeLocationKey]: { name: 'ai_agent_overview' } },
    },
  });

const links = wrapper => wrapper.findAllComponents(RouterLinkStub);
const linkNames = wrapper => links(wrapper).map(link => link.props('to').name);

describe('AgentNav', () => {
  beforeEach(() => localStorage.clear());

  it('shows Get started, Agent, then Train, Test, Deploy and Analyze groups', () => {
    const wrapper = mountNav({}, [], { channelGroups: ['chat', 'email'] });
    expect(
      wrapper.findAll('button[aria-expanded]').map(button => button.text())
    ).toEqual(['Train', 'Test', 'Deploy', 'Analyze']);
    expect(linkNames(wrapper)).toEqual([
      'ai_agent_get_started',
      'ai_agent_agent',
      'ai_agent_train_with_ai',
      'ai_agent_content',
      'ai_agent_answers',
      'ai_agent_data',
      'ai_agent_connectors',
      'ai_agent_guidance',
      'ai_agent_observations',
      'ai_agent_saved_replies',
      'ai_agent_glossary',
      'ai_agent_tools',
      'ai_agent_attributes',
      'ai_agent_escalation',
      'ai_agent_procedures',
      'ai_agent_tests',
      'ai_agent_playground',
      'ai_agent_deploy',
      'ai_agent_deploy',
      'ai_agent_overview',
      'ai_agent_sessions',
      'ai_agent_spend',
      'ai_agent_performance',
    ]);
  });

  it('lists the Train links in order', () => {
    const wrapper = mountNav({}, [], { channelGroups: ['chat'] });
    const train = wrapper.findAll('ul')[0].findAllComponents(RouterLinkStub);
    expect(train.map(link => link.text())).toEqual([
      'ChatGPT and Claude',
      'Content',
      'Answers',
      'Data',
      'Connectors',
      'Policies',
      'Observations',
      'Saved replies',
      'Glossary',
      'Tools',
      'Attributes',
      'Escalation',
      'Procedures',
    ]);
  });

  it('gives every group heading and every link an icon', () => {
    const wrapper = mountNav({}, [], { channelGroups: ['chat', 'sms'] });
    wrapper
      .findAll('button[aria-expanded]')
      .forEach(button =>
        expect(button.find('span[class*="i-lucide-"]').exists()).toBe(true)
      );
    links(wrapper).forEach(link =>
      expect(link.find('span[class*="i-lucide-"]').exists()).toBe(true)
    );
  });

  it('folding a group hides its links and remembers it', async () => {
    const wrapper = mountNav({}, [], { channelGroups: ['chat'] });
    const train = wrapper
      .findAll('button[aria-expanded]')
      .find(button => button.text() === 'Train');
    expect(train.attributes('aria-expanded')).toBe('true');
    await train.trigger('click');
    expect(train.attributes('aria-expanded')).toBe('false');
    expect(linkNames(wrapper)).not.toContain('ai_agent_content');
    expect(JSON.parse(localStorage.getItem('magpie-nav-folded'))).toEqual([
      'TRAIN',
    ]);
  });

  it('starts folded when it was folded last time', () => {
    localStorage.setItem('magpie-nav-folded', '["TEST"]');
    const wrapper = mountNav({}, [], { channelGroups: ['chat'] });
    expect(linkNames(wrapper)).not.toContain('ai_agent_tests');
  });

  it('lists only the channel types the account has', () => {
    const wrapper = mountNav({}, [], { channelGroups: ['email'] });
    const deploy = links(wrapper).filter(
      link => link.props('to').name === 'ai_agent_deploy'
    );
    expect(deploy).toHaveLength(1);
    expect(deploy[0].props('to')).toEqual({
      name: 'ai_agent_deploy',
      params: { channel: 'email' },
    });
    expect(deploy[0].text()).toContain('Email');
  });

  it('shows a settings link when there are no inboxes', () => {
    const wrapper = mountNav({}, [], { channelGroups: [] });
    const settings = links(wrapper).find(
      link => link.props('to').name === 'settings_inbox_list'
    );
    expect(settings.text()).toContain('Channels');
    expect(settings.find('span[class*="i-lucide-"]').exists()).toBe(true);
    expect(linkNames(wrapper)).not.toContain('ai_agent_deploy');
  });

  it('marks a live channel with a teal dot and a draft one with amber', () => {
    const wrapper = mountNav({}, [], {
      channelGroups: ['chat', 'email', 'sms'],
      channelStatus: { chat: 'live', email: 'draft', sms: 'off' },
    });
    const dots = links(wrapper)
      .filter(link => link.props('to').name === 'ai_agent_deploy')
      .map(link => link.find('span.size-2.rounded-full').classes());
    expect(dots[0]).toContain('bg-n-teal-9');
    expect(dots[1]).toContain('bg-n-amber-9');
    expect(dots[2]).toContain('bg-n-slate-7');
  });

  it('marks unpublished Train pages', () => {
    const wrapper = mountNav({}, ['guidance']);
    const byName = name =>
      links(wrapper).find(link => link.props('to').name === name);
    expect(byName('ai_agent_guidance').attributes('aria-label')).toContain(
      'Not published'
    );
    expect(byName('ai_agent_data').attributes('aria-label')).toBeUndefined();
  });

  it('marks Agent unpublished', () => {
    const wrapper = mountNav({}, ['agent']);
    const agent = links(wrapper).find(
      link => link.props('to').name === 'ai_agent_agent'
    );
    expect(agent.attributes('aria-label')).toContain('Not published');
    expect(agent.find('span.size-2.rounded-full').exists()).toBe(true);
  });

  it('marks unpublished Tools', () => {
    const wrapper = mountNav({}, ['tools']);
    const tools = links(wrapper).find(
      link => link.props('to').name === 'ai_agent_tools'
    );
    expect(tools.attributes('aria-label')).toContain('Not published');
  });

  it('marks unpublished Observations', () => {
    const wrapper = mountNav({}, ['observations']);
    const byName = name =>
      links(wrapper).find(link => link.props('to').name === name);
    expect(byName('ai_agent_observations').attributes('aria-label')).toContain(
      'Not published'
    );
    expect(
      byName('ai_agent_observations').find('span.size-2.rounded-full').exists()
    ).toBe(true);
    expect(
      byName('ai_agent_glossary').attributes('aria-label')
    ).toBeUndefined();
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
      ['', 'ai_agent_get_started'],
      ['overview', 'ai_agent_overview'],
      ['train-with-ai', 'ai_agent_train_with_ai'],
      ['content', 'ai_agent_content'],
      ['answers', 'ai_agent_answers'],
      ['data', 'ai_agent_data'],
      ['connectors', 'ai_agent_connectors'],
      ['agent', 'ai_agent_agent'],
      ['tools', 'ai_agent_tools'],
      ['guidance', 'ai_agent_guidance'],
      ['observations', 'ai_agent_observations'],
      ['saved-replies', 'ai_agent_saved_replies'],
      ['glossary', 'ai_agent_glossary'],
      ['attributes', 'ai_agent_attributes'],
      ['escalation', 'ai_agent_escalation'],
      ['procedures', 'ai_agent_procedures'],
      ['tests', 'ai_agent_tests'],
      ['playground', 'ai_agent_playground'],
      ['deploy/:channel', 'ai_agent_deploy'],
      ['versions', 'ai_agent_versions'],
      ['performance', 'ai_agent_performance'],
      ['sessions', 'ai_agent_sessions'],
      ['sessions/:conversationId', 'ai_agent_session'],
      ['spend', 'ai_agent_spend'],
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
    router.push('/ai-agent/deploy/email');
    await router.isReady();
    const wrapper = mount(AgentNav, {
      props: { channelGroups: ['chat', 'email'] },
      global: { plugins: [router] },
    });
    await flushPromises();
    const marked = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'))
      .map(link => link.text());
    expect(marked).toEqual(['Email']);

    await router.push('/ai-agent/sessions/12');
    await flushPromises();
    const onSession = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'));
    expect(onSession.map(link => link.text())).toEqual(['Sessions']);
    expect(onSession[0].attributes('aria-current')).toBe('page');

    expect(
      wrapper
        .findAll('a')
        .map(link => link.text())
        .filter(text =>
          ['Overview', 'Sessions', 'Spend', 'Performance'].includes(text)
        )
    ).toEqual(['Overview', 'Sessions', 'Spend', 'Performance']);

    await router.push('/ai-agent/procedures/abc');
    await flushPromises();
    const onProcedure = wrapper
      .findAll('a')
      .filter(link => link.classes().includes('font-medium'))
      .map(link => link.text());
    expect(onProcedure).toEqual(['Procedures']);
  });
});
