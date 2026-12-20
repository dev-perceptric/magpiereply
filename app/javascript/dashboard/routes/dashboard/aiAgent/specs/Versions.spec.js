import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import Versions from '../pages/Versions.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { releases: vi.fn(), rollbackRelease: vi.fn() },
}));

const NOW = Math.floor(Date.now() / 1000);
const release = (number, over = {}) => ({
  number,
  note: null,
  sections: ['guidance'],
  by: 'Dana',
  rolled_back_from: null,
  created_at: new Date((NOW - 3 * 3600) * 1000).toISOString(),
  ...over,
});

const mountPage = async (data, published = ref(0)) => {
  aiAgentAPI.releases.mockResolvedValue({ data });
  const wrapper = mount(Versions, {
    attachTo: document.body,
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
      provide: { aiAgent: { published, reloadNeeds: vi.fn() } },
    },
  });
  await flushPromises();
  return { wrapper, published };
};

const rows = wrapper => wrapper.findAll('[data-test="release"]');

describe('Versions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('lists releases newest first with Live on the live one', async () => {
    const { wrapper } = await mountPage({
      releases: [release(1), release(3, { note: 'New tone' }), release(2)],
      live: 3,
    });
    const list = rows(wrapper);
    expect(list).toHaveLength(3);
    expect(list[0].text()).toContain('Version 3');
    expect(list[0].text()).toContain('Live');
    expect(list[0].text()).not.toContain('Previously live');
    expect(list[0].text()).toContain('Published by Dana');
    expect(list[0].text()).toContain('3 hours ago');
    expect(list[0].text()).toContain('New tone');
    expect(list[0].text()).not.toContain('Roll back');
    expect(list[1].text()).toContain('Version 2');
    expect(list[1].text()).toContain('Previously live');
    expect(list[1].text()).toContain('Roll back');
    expect(list[2].text()).toContain('Version 1');
    wrapper.unmount();
  });

  it('marks Live by the live number, not the first row', async () => {
    const { wrapper } = await mountPage({
      releases: [release(3), release(2)],
      live: 2,
    });
    const list = rows(wrapper);
    expect(list[0].text()).toContain('Previously live');
    expect(list[1].text()).toContain('Live');
    expect(list[1].text()).not.toContain('Previously live');
    wrapper.unmount();
  });

  it('names sections as the nav does, with the nav icons', async () => {
    const { wrapper } = await mountPage({
      releases: [
        release(1, {
          sections: ['basics', 'guidance', 'customer_data', 'procedures'],
        }),
      ],
      live: 1,
    });
    const text = rows(wrapper)[0].text();
    expect(text).toContain('Agent');
    expect(text).toContain('Policies');
    expect(text).toContain('Data');
    expect(rows(wrapper)[0].find('.i-lucide-bot').exists()).toBe(true);
    expect(text).toContain('Procedures');
    expect(rows(wrapper)[0].find('.i-lucide-compass').exists()).toBe(true);
    expect(rows(wrapper)[0].find('.i-lucide-database').exists()).toBe(true);
    expect(rows(wrapper)[0].find('.i-lucide-list-checks').exists()).toBe(true);
    wrapper.unmount();
  });

  it('shows one chip when basics and guidance both changed', async () => {
    const { wrapper } = await mountPage({
      releases: [release(1, { sections: ['basics', 'guidance'] })],
      live: 1,
    });
    const chips = rows(wrapper)[0].findAll('.i-lucide-compass');
    expect(chips).toHaveLength(1);
    wrapper.unmount();
  });

  it('shows rolled back releases', async () => {
    const { wrapper } = await mountPage({
      releases: [release(4, { rolled_back_from: 2 })],
      live: 4,
    });
    expect(rows(wrapper)[0].text()).toContain('Rolled back to version 2');
    wrapper.unmount();
  });

  it('asks first, then calls rollbackRelease and reloads', async () => {
    const { wrapper, published } = await mountPage({
      releases: [release(2), release(1)],
      live: 2,
    });
    aiAgentAPI.rollbackRelease.mockResolvedValue({ data: { release: {} } });
    aiAgentAPI.releases.mockResolvedValue({
      data: {
        releases: [release(3, { rolled_back_from: 1 }), release(2), release(1)],
        live: 3,
      },
    });

    await rows(wrapper)[1].find('button').trigger('click');
    expect(aiAgentAPI.rollbackRelease).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Go back to version 1?');
    expect(wrapper.text()).toContain(
      'Customers get version 1 right away. Your unpublished changes are replaced.'
    );

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(aiAgentAPI.rollbackRelease).toHaveBeenCalledWith(1);
    expect(published.value).toBe(1);
    expect(rows(wrapper)).toHaveLength(3);
    wrapper.unmount();
  });

  it('shows the error when the version is gone', async () => {
    const { wrapper, published } = await mountPage({
      releases: [release(2), release(1)],
      live: 2,
    });
    aiAgentAPI.rollbackRelease.mockRejectedValue({
      response: { data: { error: "That version doesn't exist." } },
    });
    await rows(wrapper)[1].find('button').trigger('click');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(useAlert).toHaveBeenCalledWith("That version doesn't exist.");
    expect(published.value).toBe(0);
    wrapper.unmount();
  });

  it('shows the empty text', async () => {
    const { wrapper } = await mountPage({ releases: [], live: null });
    expect(wrapper.text()).toContain(
      'Nothing published yet. Your first publish shows up here.'
    );
    expect(wrapper.find('.i-lucide-git-branch').exists()).toBe(true);
    wrapper.unmount();
  });
});
