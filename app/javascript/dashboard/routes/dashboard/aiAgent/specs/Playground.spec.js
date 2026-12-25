import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Playground from '../pages/Playground.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { preview: vi.fn() } }));

const mountPage = () =>
  mount(Playground, {
    global: {
      provide: {
        aiAgent: { unpublished: ref(['guidance']), openPublish: vi.fn() },
      },
      directives: { tooltip: () => {} },
    },
  });
const ask = async (wrapper, text) => {
  await wrapper.find('form input').setValue(text);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('Playground', () => {
  it('asks the live and the draft version, each with its own chat so far', async () => {
    aiAgentAPI.preview.mockImplementation(async ({ useDraft }) => ({
      data: { reply: useDraft ? 'New answer' : 'Old answer' },
    }));
    const wrapper = mountPage();
    await ask(wrapper, 'Refunds?');
    expect(wrapper.find('[data-test="LIVE"]').text()).toContain('Old answer');
    expect(wrapper.find('[data-test="DRAFT"]').text()).toContain('New answer');

    await ask(wrapper, 'And in Canada?');
    const [live, draft] = aiAgentAPI.preview.mock.calls
      .slice(-2)
      .map(([request]) => request);
    expect(live.messages.map(({ content }) => content)).toEqual([
      'Refunds?',
      'Old answer',
      'And in Canada?',
    ]);
    expect(draft.messages[1].content).toBe('New answer');
  });

  it("shows one side's trouble without losing the other", async () => {
    aiAgentAPI.preview.mockImplementation(async ({ useDraft }) => {
      if (useDraft) throw new Error('offline');
      return { data: { reply: 'Old answer' } };
    });
    const wrapper = mountPage();
    await ask(wrapper, 'Refunds?');
    expect(wrapper.find('[data-test="LIVE"]').text()).toContain('Old answer');
    expect(wrapper.find('[role="alert"]').text()).toBe(
      "Magpie couldn't answer. Try again."
    );
  });
});
