import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { createMemoryHistory, createRouter } from 'vue-router';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import DraftWithAiDialog from '../components/DraftWithAiDialog.vue';
import { useNavCollapse } from '../composables/useNavCollapse';

withFullI18n();

const mountHeader = (props = {}, aiAgent = {}) =>
  mount(AgentPageHeader, {
    props: { title: 'Guidance', ...props },
    slots: { actions: '<button class="from-page">New</button>' },
    global: { provide: { aiAgent } },
  });

const buttonNamed = (wrapper, name) =>
  wrapper.findAll('button').find(button => button.text().includes(name));

describe('AgentPageHeader', () => {
  beforeEach(() => localStorage.clear());

  it('shows the title and Beta', () => {
    const wrapper = mountHeader({ beta: true });
    expect(wrapper.find('h1').text()).toBe('Guidance');
    expect(wrapper.text()).toContain('Beta');
    expect(mountHeader().text()).not.toContain('Beta');
    expect(wrapper.find('.from-page').exists()).toBe(true);
  });

  it('Preview calls openPreview', async () => {
    const openPreview = vi.fn();
    const wrapper = mountHeader({}, { openPreview });
    await buttonNamed(wrapper, 'Preview').trigger('click');
    expect(openPreview).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.i-lucide-message-square-text').exists()).toBe(true);
  });

  it('the menu button collapses the sidebar and remembers it', async () => {
    const sidebar = useNavCollapse();
    const wrapper = mountHeader({}, { sidebar });
    const menu = () => wrapper.find('button[aria-label="Hide menu"]');
    expect(menu().exists()).toBe(true);
    await menu().trigger('click');
    expect(localStorage.getItem('magpie-nav-collapsed')).toBe('true');
    expect(wrapper.find('button[aria-label="Show menu"]').exists()).toBe(true);
  });

  describe('Draft with AI', () => {
    const mountOn = async name => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', name, component: { template: '<div />' } }],
      });
      await router.push('/');
      return mount(AgentPageHeader, {
        props: { title: 'Policies' },
        global: {
          plugins: [router],
          provide: { aiAgent: {} },
          stubs: { DraftWithAiDialog: true },
        },
      });
    };

    it('the button shows on Policies and hides on Tools', async () => {
      const policies = await mountOn('ai_agent_guidance');
      expect(buttonNamed(policies, 'Draft with AI')).toBeDefined();
      const tools = await mountOn('ai_agent_tools');
      expect(buttonNamed(tools, 'Draft with AI')).toBeUndefined();
    });

    it("drafts for the page's section, and closes", async () => {
      const wrapper = await mountOn('ai_agent_saved_replies');
      await buttonNamed(wrapper, 'Draft with AI').trigger('click');
      const dialog = wrapper.findComponent(DraftWithAiDialog);
      expect(dialog.props('section')).toBe('saved_replies');
      await dialog.vm.$emit('close');
      expect(wrapper.findComponent(DraftWithAiDialog).exists()).toBe(false);
    });
  });
});
