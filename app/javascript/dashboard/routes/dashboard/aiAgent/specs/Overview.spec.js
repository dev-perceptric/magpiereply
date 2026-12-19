import { ref } from 'vue';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Overview from '../pages/Overview.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { overview: vi.fn() } }));

const overview = (overrides = {}) => ({
  last_30_days: { conversations: 1240, solved_by_magpie: 812, handed_off: 300 },
  previous_30_days: { conversations: 1000, solved_by_magpie: 610 },
  weeks: [],
  needs: [],
  ...overrides,
});

const mountPage = async (data, inboxes = []) => {
  aiAgentAPI.overview.mockResolvedValue({ data });
  const wrapper = mount(Overview, {
    global: {
      stubs: { RouterLink: RouterLinkStub },
      provide: { aiAgent: { agent: ref({ connected: true, inboxes }) } },
    },
  });
  await flushPromises();
  return wrapper;
};

describe('Overview page', () => {
  it('writes the summary sentence', async () => {
    const wrapper = await mountPage(overview());
    expect(wrapper.text()).toContain(
      "Magpie solved 812 of 1,240 chats on its own. That's 65%, up 4 points from last month."
    );
  });

  it('hides Needs you when nothing needs attention', async () => {
    const wrapper = await mountPage(overview());
    expect(wrapper.text()).not.toContain('Needs you');
    expect(wrapper.text()).not.toContain('Nothing needs you');
  });

  it('says when the share went down', async () => {
    const wrapper = await mountPage(
      overview({
        previous_30_days: { conversations: 100, solved_by_magpie: 70 },
      })
    );
    expect(wrapper.text()).toContain(
      "That's 65%, down 5 points from last month."
    );
  });

  it('first month has no comparison', async () => {
    const wrapper = await mountPage(
      overview({ previous_30_days: { conversations: 0, solved_by_magpie: 0 } })
    );
    expect(wrapper.text()).toContain(
      "Magpie solved 812 of 1,240 chats on its own. That's 65%."
    );
    expect(wrapper.text()).not.toContain('last month');
  });

  it('empty state', async () => {
    const wrapper = await mountPage(
      overview({
        last_30_days: { conversations: 0, solved_by_magpie: 0, handed_off: 0 },
      })
    );
    expect(wrapper.text()).toContain(
      'No chats yet. Turn Magpie on for a channel to get started.'
    );
    const links = wrapper
      .findAllComponents(RouterLinkStub)
      .map(link => link.props('to').name);
    expect(links).toContain('ai_agent_get_started');
  });

  it('empty state with a channel already on says chats will show up', async () => {
    const wrapper = await mountPage(
      overview({
        last_30_days: { conversations: 0, solved_by_magpie: 0, handed_off: 0 },
      }),
      [{ inbox_id: 1, mode: 'draft' }]
    );
    expect(wrapper.text()).toContain(
      "No chats yet. Magpie is on, so they'll show up here."
    );
    expect(wrapper.text()).not.toContain('Turn Magpie on');
  });

  it('links each need', async () => {
    const wrapper = await mountPage(
      overview({
        needs: [
          {
            kind: 'test_failing',
            title: 'The last replay test passed 7 of 10',
            detail: 'Look at the replies that missed.',
            link: 'tests',
          },
        ],
      })
    );
    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find(item =>
        item.text().includes('The last replay test passed 7 of 10')
      );
    expect(link.props('to').name).toBe('ai_agent_tests');
  });
});
