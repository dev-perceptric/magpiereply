import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Review from '../pages/Review.vue';
import { change, changeSet } from './changes';

withFullI18n();

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ({ value: [{ id: 4, name: 'Website chat' }] }),
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    changeSet: vi.fn(),
    keepChange: vi.fn(),
    dropChange: vi.fn(),
    keepChangeSet: vi.fn(),
    dropChangeSet: vi.fn(),
  },
}));

const answer = (changes, set = {}) => ({
  data: { set: changeSet(set), changes },
});

let aiAgent;
const mountPage = async () => {
  aiAgent = {
    trainChanged: ref(0),
    unpublished: ref([]),
    reloadNeeds: vi.fn(),
    openPublish: vi.fn(),
  };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:accountId', name: 'ai_agent_review', component: Review },
      { path: '/agent', name: 'ai_agent_agent', component: Review },
      { path: '/glossary', name: 'ai_agent_glossary', component: Review },
    ],
  });
  await router.push('/3');
  const wrapper = mount(Review, {
    props: { setId: '7' },
    global: { plugins: [router], provide: { aiAgent } },
  });
  await flushPromises();
  return wrapper;
};
const button = (wrapper, label) =>
  wrapper.findAll('button').find(b => b.text() === label);

describe('Review', () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.useRealTimers());

  it('shows where the drafts came from and when', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([change()], { origin: 'ask', request: 'Shorten refunds' })
    );
    const wrapper = await mountPage();
    expect(aiAgentAPI.changeSet).toHaveBeenCalledWith('7');
    expect(wrapper.text()).toContain('Ask AI');
    expect(wrapper.text()).toContain('Dec 21, 2026');
    expect(wrapper.text()).toContain('Shorten refunds');
  });

  it('says which pages a build could not finish', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([change()], { missed_sections: ['agent', 'basics', 'glossary'] })
    );
    const missed = (await mountPage()).find('[data-test="missed"]');
    expect(missed.text()).toContain("Magpie couldn't finish these pages");
    expect(missed.findAll('a').map(link => link.text())).toEqual([
      'Agent',
      'Glossary',
    ]);
    expect(missed.findAll('a')[1].attributes('href')).toBe('/glossary');
  });

  it('does not say it found nothing when part of the build failed', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([], { missed_sections: ['glossary'] })
    );
    const wrapper = await mountPage();
    expect(wrapper.find('[data-test="missed"]').exists()).toBe(true);
    expect(wrapper.text()).not.toContain("didn't find anything");
  });

  it('publish waits until nothing is pending', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(answer([change()]));
    aiAgentAPI.keepChange.mockResolvedValue(
      answer([change({ status: 'kept' })])
    );
    const wrapper = await mountPage();
    expect(button(wrapper, 'Publish').element.disabled).toBe(true);
    expect(wrapper.text()).toContain('Keep or drop each draft first.');

    await button(wrapper, 'Keep').trigger('click');
    await flushPromises();
    aiAgent.unpublished.value = ['guidance'];
    await flushPromises();
    expect(wrapper.text()).not.toContain('Keep or drop each draft first.');
    await button(wrapper, 'Publish').trigger('click');
    expect(aiAgent.openPublish).toHaveBeenCalledTimes(1);
  });

  it('has no Publish when everything is live already', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([change({ status: 'dropped' })])
    );
    const wrapper = await mountPage();
    expect(button(wrapper, 'Publish')).toBeUndefined();
    expect(button(wrapper, 'Keep all')).toBeUndefined();
  });

  it('keep all and drop all', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([change(), change({ id: 2 })])
    );
    aiAgentAPI.keepChangeSet.mockResolvedValue({
      data: {
        ...answer([change({ status: 'kept' }), change({ id: 2 })]).data,
        kept: 1,
        failed: [{ id: 2, error: 'This changed.' }],
      },
    });
    aiAgentAPI.dropChangeSet.mockResolvedValue(
      answer([change({ status: 'kept' }), change({ id: 2, status: 'dropped' })])
    );
    const wrapper = await mountPage();
    await button(wrapper, 'Keep all').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-change="2"] [role="alert"]').text()).toBe(
      'This changed.'
    );
    await button(wrapper, 'Drop all').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.dropChangeSet).toHaveBeenCalledWith('7');
    expect(wrapper.find('[data-change="2"]').text()).toContain('Dropped');
  });

  it('an error from keep shows on its row', async () => {
    const sentence =
      'This changed after the draft was made. Drop it, or ask again.';
    aiAgentAPI.changeSet.mockResolvedValue(answer([change()]));
    aiAgentAPI.keepChange.mockRejectedValue({
      response: { status: 409, data: { error: sentence } },
    });
    const wrapper = await mountPage();
    await button(wrapper, 'Keep').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-change="1"] [role="alert"]').text()).toBe(
      sentence
    );
  });

  it('waits for a set Magpie is still drafting', async () => {
    vi.useFakeTimers();
    aiAgentAPI.changeSet
      .mockResolvedValueOnce(answer([], { status: 'working', origin: 'draft' }))
      .mockResolvedValue(answer([change()], { origin: 'draft' }));
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain('Magpie is drafting…');
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).not.toContain('Magpie is drafting…');
    expect(wrapper.find('[data-change="1"]').exists()).toBe(true);
  });

  it('says why a set failed, and when one came back empty', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(
      answer([], { status: 'failed', error: "Magpie couldn't finish." })
    );
    const failed = await mountPage();
    expect(failed.find('[role="alert"]').text()).toBe(
      "Magpie couldn't finish."
    );

    aiAgentAPI.changeSet.mockResolvedValue(answer([]));
    const empty = await mountPage();
    expect(empty.text()).toContain("Magpie didn't find anything to change.");
  });

  it('opens another set when the address changes', async () => {
    aiAgentAPI.changeSet.mockResolvedValue(answer([change()]));
    const wrapper = await mountPage();
    await wrapper.setProps({ setId: '8' });
    await flushPromises();
    expect(aiAgentAPI.changeSet).toHaveBeenLastCalledWith('8');
  });
});
