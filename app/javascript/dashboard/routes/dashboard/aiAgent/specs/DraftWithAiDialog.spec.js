import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import DraftWithAiDialog from '../components/DraftWithAiDialog.vue';
import { change, changeSet } from './changes';

withFullI18n();

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ({ value: [{ id: 4, name: 'Website chat' }] }),
}));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    aiUsage: vi.fn(),
    draftWithAi: vi.fn(),
    changeSet: vi.fn(),
    keepChange: vi.fn(),
    dropChange: vi.fn(),
  },
}));

const counts = { pending: 0, kept: 0, dropped: 0 };
const working = changeSet({ origin: 'draft', status: 'working', counts });

let wrapper;
const mountDialog = async () => {
  wrapper = mount(DraftWithAiDialog, {
    props: { section: 'guidance' },
    attachTo: document.body,
    global: {
      provide: { aiAgent: { trainChanged: ref(0), reloadNeeds: vi.fn() } },
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
  return wrapper;
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const draft = async () => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};
const alertText = () => wrapper.find('[role="alert"]').text();

describe('DraftWithAiDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    aiAgentAPI.aiUsage.mockResolvedValue({
      data: { requests_used: 12, requests_limit: 200 },
    });
    aiAgentAPI.draftWithAi.mockResolvedValue({ data: { set: working } });
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: working, changes: [] },
    });
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it('sends no notes and no conversations unless asked', async () => {
    await mountDialog();
    expect(wrapper.text()).toContain('188 AI requests left this month');
    await draft();
    expect(aiAgentAPI.draftWithAi).toHaveBeenCalledWith('guidance', {
      instructions: '',
      includeConversations: false,
    });
  });

  it('sends notes and the conversations choice', async () => {
    await mountDialog();
    await wrapper.find('textarea').setValue(' Refunds and shipping ');
    await wrapper.find('[role="switch"]').trigger('click');
    await draft();
    expect(aiAgentAPI.draftWithAi).toHaveBeenCalledWith('guidance', {
      instructions: 'Refunds and shipping',
      includeConversations: true,
    });
  });

  it('shows that Magpie is drafting until the set is ready, then the drafts with keep and drop', async () => {
    const ready = changes => ({
      data: { set: changeSet({ origin: 'draft' }), changes },
    });
    aiAgentAPI.changeSet
      .mockResolvedValueOnce({ data: { set: working, changes: [] } })
      .mockResolvedValue(ready([change(), change({ id: 2 })]));
    aiAgentAPI.keepChange.mockResolvedValue(
      ready([change({ status: 'kept' }), change({ id: 2 })])
    );
    await mountDialog();
    await draft();
    const waiting = 'Magpie is drafting. This usually takes under a minute.';
    expect(wrapper.text()).toContain(waiting);
    expect(wrapper.find('textarea').exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).toContain(waiting);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).not.toContain(waiting);
    expect(button('Keep all')).toBeDefined();
    expect(button('Drop')).toBeDefined();
    await button('Keep').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-change="1"]').text()).toContain('Kept');
  });

  it('shows the failed sentence when the set fails, and tries again with the same notes', async () => {
    const sentence = "Magpie couldn't draft that. Try again in a moment.";
    aiAgentAPI.changeSet.mockResolvedValue({
      data: {
        set: changeSet({ status: 'failed', error: sentence, counts }),
        changes: [],
      },
    });
    await mountDialog();
    await wrapper.find('textarea').setValue('Refunds');
    await draft();
    await vi.advanceTimersByTimeAsync(2000);
    expect(alertText()).toBe(sentence);
    expect(wrapper.find('textarea').element.value).toBe('Refunds');
    expect(button('Try again')).toBeDefined();
    await draft();
    expect(aiAgentAPI.draftWithAi).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('gives up after three minutes', async () => {
    await mountDialog();
    await draft();
    await vi.advanceTimersByTimeAsync(180000);
    expect(alertText()).toBe(
      "Magpie couldn't draft that. Try again in a moment."
    );
  });

  it('stops polling when closed', async () => {
    await mountDialog();
    await draft();
    await button('Close').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.changeSet).not.toHaveBeenCalled();
  });

  it('shows the limit sentence on 429', async () => {
    const sentence =
      "You've used this month's 200 AI requests. They come back on January 1.";
    aiAgentAPI.draftWithAi.mockRejectedValue({
      response: { status: 429, data: { error: sentence } },
    });
    await mountDialog();
    await draft();
    expect(alertText()).toBe(sentence);
  });

  it('refuses notes over 1,000 characters', async () => {
    await mountDialog();
    await wrapper.find('textarea').setValue('a'.repeat(1001));
    expect(button('Draft').element.disabled).toBe(true);
    await draft();
    expect(aiAgentAPI.draftWithAi).not.toHaveBeenCalled();
    await wrapper.find('textarea').setValue('a'.repeat(1000));
    expect(button('Draft').element.disabled).toBe(false);
  });

  it('pressing Enter in the results never drafts again', async () => {
    aiAgentAPI.changeSet.mockResolvedValue({
      data: { set: changeSet(), changes: [change()] },
    });
    await mountDialog();
    await draft();
    await vi.advanceTimersByTimeAsync(2000);
    await draft();
    expect(aiAgentAPI.draftWithAi).toHaveBeenCalledTimes(1);
  });
});
