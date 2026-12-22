import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import QuestionTests from '../components/QuestionTests.vue';

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    questions: vi.fn(),
    addQuestion: vi.fn(),
    removeQuestion: vi.fn(),
    runQuestions: vi.fn(),
    tests: vi.fn(),
    testCases: vi.fn(),
  },
}));

withFullI18n();

const saved = { id: 1, question: 'Refund time?', expected: 'Five days.' };
const run = (status, extra = {}) => ({
  id: 8,
  kind: 'questions',
  status,
  cases: 3,
  passed: 2,
  startedAt: '2026-12-15T10:00:00Z',
  ...extra,
});
const caseFor = (verdict, question) => ({
  question,
  reference: 'Reference',
  candidate: `Answer to ${question}`,
  verdict,
  reason: `${verdict} reason`,
});

const mountPage = async () => {
  const wrapper = mount(QuestionTests);
  await flushPromises();
  return wrapper;
};
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(b => b.text().includes(text));

describe('QuestionTests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    aiAgentAPI.questions.mockResolvedValue({ data: { questions: [saved] } });
    aiAgentAPI.tests.mockResolvedValue({ data: { tests: [] } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a question kept from an AI draft without a reload', async () => {
    const trainChanged = ref(0);
    const wrapper = mount(QuestionTests, {
      global: { provide: { aiAgent: { trainChanged } } },
    });
    await flushPromises();
    aiAgentAPI.questions.mockResolvedValue({
      data: {
        questions: [
          saved,
          { id: 2, question: 'Do you ship abroad?', expected: 'Yes.' },
        ],
      },
    });
    trainChanged.value += 1;
    await flushPromises();
    expect(wrapper.text()).toContain('Do you ship abroad?');
  });

  it('adds a question and clears the form', async () => {
    aiAgentAPI.addQuestion.mockResolvedValue({ data: saved });
    const wrapper = await mountPage();
    await wrapper.find('input').setValue('  Refund time?  ');
    await wrapper.find('textarea').setValue('Five days.');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(aiAgentAPI.addQuestion).toHaveBeenCalledWith({
      question: 'Refund time?',
      expected: 'Five days.',
    });
    expect(wrapper.find('input').element.value).toBe('');
    expect(wrapper.find('textarea').element.value).toBe('');
    expect(aiAgentAPI.questions).toHaveBeenCalledTimes(2);
  });

  it('keeps Add off until both fields have text', async () => {
    const wrapper = await mountPage();
    const add = buttonByText(wrapper, 'Add');
    expect(add.attributes('disabled')).toBeDefined();
    await wrapper.find('input').setValue('Q');
    expect(add.attributes('disabled')).toBeDefined();
    await wrapper.find('textarea').setValue('A');
    expect(add.attributes('disabled')).toBeUndefined();
  });

  it('deletes a question and reloads the list', async () => {
    aiAgentAPI.removeQuestion.mockResolvedValue({});
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'Delete').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.removeQuestion).toHaveBeenCalledWith(1);
    expect(aiAgentAPI.questions).toHaveBeenCalledTimes(2);
  });

  it('disables Run with no questions', async () => {
    aiAgentAPI.questions.mockResolvedValue({ data: { questions: [] } });
    const wrapper = await mountPage();
    expect(
      buttonByText(wrapper, 'Run 0 questions').attributes('disabled')
    ).toBeDefined();
    expect(wrapper.text()).not.toContain('No questions yet.');
  });

  it('starts a run from the Run button', async () => {
    aiAgentAPI.runQuestions.mockResolvedValue({ data: { id: 8 } });
    const wrapper = await mountPage();
    await buttonByText(wrapper, 'Run 1 question').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.runQuestions).toHaveBeenCalled();
  });

  it('shows wrong answers first in the latest run', async () => {
    aiAgentAPI.tests.mockResolvedValue({
      data: {
        tests: [
          run('done'),
          { ...run('done'), id: 3, kind: 'replay', passed: 0 },
        ],
      },
    });
    aiAgentAPI.testCases.mockResolvedValue({
      data: {
        cases: [
          caseFor('same', 'Same Q'),
          caseFor('wrong', 'Wrong Q'),
          caseFor('fine', 'Fine Q'),
        ],
      },
    });
    const wrapper = await mountPage();

    expect(aiAgentAPI.testCases).toHaveBeenCalledWith(8);
    expect(wrapper.text()).toContain('2 of 3 passed');
    const items = wrapper.findAll('ul')[1].findAll('li');
    expect(items.map(item => item.text())).toEqual([
      expect.stringContaining('Wrong Q'),
      expect.stringContaining('Fine Q'),
      expect.stringContaining('Same Q'),
    ]);
    expect(items[0].text()).toContain('Wrong');
    expect(items[0].text()).toContain('Answer to Wrong Q');
    expect(items[0].text()).toContain('wrong reason');
  });

  it('polls while a run is going and stops after', async () => {
    vi.useFakeTimers();
    aiAgentAPI.tests
      .mockResolvedValueOnce({ data: { tests: [run('running')] } })
      .mockResolvedValue({ data: { tests: [run('done')] } });
    aiAgentAPI.testCases.mockResolvedValue({ data: { cases: [] } });
    const wrapper = await mountPage();

    expect(aiAgentAPI.tests).toHaveBeenCalledTimes(1);
    expect(
      buttonByText(wrapper, 'Running…').attributes('disabled')
    ).toBeDefined();

    await vi.advanceTimersByTimeAsync(5000);
    expect(aiAgentAPI.tests).toHaveBeenCalledTimes(2);
    expect(wrapper.emitted('finished')).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(20000);
    expect(aiAgentAPI.tests).toHaveBeenCalledTimes(2);
  });
});
