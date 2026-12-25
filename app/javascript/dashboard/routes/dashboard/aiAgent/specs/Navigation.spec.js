import { defineComponent, h, ref } from 'vue';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import {
  createRouter,
  createMemoryHistory,
  routeLocationKey,
} from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import AgentNav from '../components/AgentNav.vue';
import PageSteps from '../components/PageSteps.vue';
import SaveStatus from '../components/SaveStatus.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import PublishBar from '../components/PublishBar.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { PAGE_ORDER } from '../constants/navigation';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { trainSection: vi.fn(), updateTrainSection: vi.fn() },
}));

const routerWith = name => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...PAGE_ORDER.map(page => ({
        name: page.name,
        path: `/${page.name}`,
        component: { render: () => null },
      })),
      {
        name: 'ai_agent_procedure',
        path: '/procedure/:id',
        component: { render: () => null },
      },
      {
        name: 'ai_agent_deploy',
        path: '/deploy/:channel',
        component: { render: () => null },
      },
    ],
  });
  router.push({ name, params: name === 'ai_agent_procedure' ? { id: 1 } : {} });
  return router;
};

const linkNames = wrapper =>
  wrapper.findAllComponents(RouterLinkStub).map(link => link.props('to').name);

describe('page finder', () => {
  beforeEach(() => localStorage.clear());

  const mountNav = (props = {}) => {
    const router = routerWith('ai_agent_overview');
    vi.spyOn(router, 'push');
    const wrapper = mount(AgentNav, {
      props: { channelGroups: ['chat'], ...props },
      attachTo: document.body,
      global: {
        plugins: [router],
        stubs: { RouterLink: RouterLinkStub },
        provide: { [routeLocationKey]: { name: 'ai_agent_overview' } },
      },
    });
    return { wrapper, router };
  };

  it('narrows the menu to pages that match', async () => {
    const { wrapper } = mountNav();
    await wrapper.find('input[type="search"]').setValue('sav');
    expect(linkNames(wrapper)).toEqual(['ai_agent_saved_replies']);
  });

  it('opens the first match on Enter and clears the box', async () => {
    const { wrapper, router } = mountNav();
    const input = wrapper.find('input[type="search"]');
    await input.setValue('spend');
    await input.trigger('keydown', { key: 'Enter' });
    expect(router.push).toHaveBeenCalledWith({ name: 'ai_agent_spend' });
    expect(input.element.value).toBe('');
  });

  it('says so when nothing matches', async () => {
    const { wrapper } = mountNav();
    await wrapper.find('input[type="search"]').setValue('zzz');
    expect(wrapper.text()).toContain('No page matches that.');
  });

  it('jumps to the finder on /', async () => {
    const { wrapper } = mountNav();
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: '/', bubbles: true })
    );
    expect(document.activeElement).toBe(
      wrapper.find('input[type="search"]').element
    );
    wrapper.unmount();
  });

  it('keeps news on a folded group', async () => {
    const { wrapper } = mountNav({
      unpublishedSections: ['guidance'],
      badges: { tests: 2 },
    });
    const [train, test] = wrapper.findAll('button[aria-expanded]');
    await train.trigger('click');
    await test.trigger('click');
    expect(train.find('.bg-n-amber-9').exists()).toBe(true);
    expect(test.text()).toContain('2');
  });
});

describe('PageSteps', () => {
  const mountSteps = async name => {
    const router = routerWith(name);
    await router.isReady();
    return mount(PageSteps, { global: { plugins: [router] } });
  };

  it('links the pages before and after in menu order', async () => {
    const wrapper = await mountSteps('ai_agent_guidance');
    expect(wrapper.text()).toContain('Back: Connectors');
    expect(wrapper.text()).toContain('Next: Observations');
  });

  it('has no Back on the first page and no Next on the last', async () => {
    const first = await mountSteps('ai_agent_get_started');
    expect(first.text()).not.toContain('Back:');
    const last = await mountSteps(PAGE_ORDER.at(-1).name);
    expect(last.text()).not.toContain('Next:');
  });
});

describe('AgentPageHeader', () => {
  const mountHeader = async (name, saveState = ref('idle')) => {
    const router = routerWith(name);
    await router.isReady();
    return mount(AgentPageHeader, {
      props: { title: 'A page' },
      global: { plugins: [router], provide: { aiAgent: { saveState } } },
    });
  };

  it('shows the group and the group color', async () => {
    const wrapper = await mountHeader('ai_agent_tests');
    expect(wrapper.find('nav').text()).toBe('Test');
    expect(wrapper.find('.bg-n-amber-3').exists()).toBe(true);
  });

  it('links a subpage back to its list', async () => {
    const wrapper = await mountHeader('ai_agent_procedure');
    expect(wrapper.find('nav').text()).toContain('Train');
    expect(wrapper.find('nav a').text()).toBe('Procedures');
  });

  it('shows how saving is going', async () => {
    const saveState = ref('saving');
    const wrapper = await mountHeader('ai_agent_guidance', saveState);
    expect(wrapper.text()).toContain('Saving…');
    saveState.value = 'saved';
    await flushPromises();
    expect(wrapper.text()).toContain('Saved');
  });
});

describe('SaveStatus', () => {
  it('stays empty before anything saves', () => {
    const wrapper = mount(SaveStatus, {
      global: { provide: { aiAgent: { saveState: ref('idle') } } },
    });
    expect(wrapper.text()).toBe('');
  });
});

describe('useTrainSection save state', () => {
  const mountSection = saveState => {
    let section;
    mount(
      defineComponent({
        setup() {
          section = useTrainSection('guidance');
          return () => h('div');
        },
      }),
      {
        global: {
          provide: {
            aiAgent: {
              published: ref(0),
              reloadNeeds: vi.fn(),
              onBeforePublish: () => () => {},
              saveState,
            },
          },
        },
      }
    );
    return () => section;
  };
  const reply = value => ({
    data: {
      draft: { value, updated_at: 't1' },
      live: { value: null },
      unpublished: true,
    },
  });

  it('reports saving, then saved', async () => {
    aiAgentAPI.trainSection.mockResolvedValue(reply('a'));
    let finish;
    aiAgentAPI.updateTrainSection.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      })
    );
    const saveState = ref('idle');
    const section = mountSection(saveState);
    await flushPromises();
    section().save('b');
    await flushPromises();
    expect(saveState.value).toBe('saving');
    finish(reply('b'));
    await flushPromises();
    expect(saveState.value).toBe('saved');
  });

  it('reports a failed save', async () => {
    aiAgentAPI.trainSection.mockResolvedValue(reply('a'));
    aiAgentAPI.updateTrainSection.mockRejectedValue(new Error('down'));
    const saveState = ref('idle');
    const section = mountSection(saveState);
    await flushPromises();
    await section().save('b');
    expect(saveState.value).toBe('error');
  });
});

describe('PublishBar after a publish', () => {
  it('says everything is live', () => {
    const wrapper = mount(PublishBar, {
      props: { sections: [], justPublished: true },
    });
    expect(wrapper.text()).toContain('Published. Everything is live.');
  });
});
