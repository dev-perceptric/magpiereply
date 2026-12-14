import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Behavior from '../pages/Behavior.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { behavior: vi.fn(), updateBehavior: vi.fn() },
}));

const SAVE_DELAY_MS = 800;
const live = {
  name: 'Magpie',
  tone: 'neutral',
  instructions: '',
  handoff_rules: [],
  updated_at: null,
};
const draft = { ...live, updated_at: '2026-12-14T09:00:00.123456+00:00' };

const mountPage = async () => {
  aiAgentAPI.behavior.mockResolvedValue({
    data: { draft, live, unpublished: false },
  });
  const reloadNeeds = vi.fn();
  const wrapper = mount(Behavior, {
    global: {
      provide: { aiAgent: { reloadNeeds, published: ref(0) } },
    },
  });
  await flushPromises();
  return { wrapper, reloadNeeds };
};

describe('Behavior page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the character count', async () => {
    const { wrapper } = await mountPage();
    await wrapper.find('textarea').setValue('a'.repeat(3990));
    expect(wrapper.text()).toContain('3,990 / 4,000');
  });

  it('marks changed fields', async () => {
    const { wrapper } = await mountPage();
    const tone = wrapper.find('fieldset');
    expect(tone.text()).not.toContain('Changed');
    await tone
      .findAll('button')
      .find(button => button.text() === 'Warm')
      .trigger('click');
    expect(tone.text()).toContain('Changed');
  });

  it('saves as a draft', async () => {
    aiAgentAPI.updateBehavior.mockResolvedValue({
      data: {
        draft: { ...draft, instructions: 'Say we.', updated_at: 'next' },
        live,
        unpublished: true,
      },
    });
    const { wrapper, reloadNeeds } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    expect(aiAgentAPI.updateBehavior).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(aiAgentAPI.updateBehavior).toHaveBeenCalledWith({
      name: 'Magpie',
      tone: 'neutral',
      instructions: 'Say we.',
      handoffRules: [],
      updatedAt: draft.updated_at,
    });
    expect(reloadNeeds).toHaveBeenCalled();
  });

  it('saves the handoff rules that are ticked', async () => {
    aiAgentAPI.updateBehavior.mockResolvedValue({
      data: { draft, live, unpublished: true },
    });
    const { wrapper } = await mountPage();
    await wrapper.find('input[type="checkbox"]').setValue(true);
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(aiAgentAPI.updateBehavior.mock.calls[0][0].handoffRules).toEqual([
      'The customer asks for a person',
    ]);
  });

  it('shows the conflict message', async () => {
    aiAgentAPI.updateBehavior.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: 'Someone else changed this. Reload to see their changes.',
        },
      },
    });
    const { wrapper } = await mountPage();
    await wrapper.find('textarea').setValue('Say we.');
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toContain(
      'Someone else changed this. Reload to see their changes.'
    );
  });
});
