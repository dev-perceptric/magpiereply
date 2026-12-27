import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Answers from '../pages/Answers.vue';
import { ANSWERS_POLL_MS } from '../constants/drafting';

withFullI18n();

const { alert } = vi.hoisted(() => ({ alert: vi.fn() }));
vi.mock('dashboard/composables', () => ({ useAlert: alert }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: {
    answers: vi.fn(),
    searchAnswers: vi.fn(),
    answerQuestion: vi.fn(),
    skipQuestion: vi.fn(),
  },
}));

const answer = (id, kind, change = {}) => ({
  id,
  question: `Question ${id}`,
  topic: `Topic ${id}`,
  kind,
  answer: '',
  sources: [],
  options: [],
  asked: 0,
  money: false,
  ask: false,
  wrong: false,
  chats: [],
  ...change,
});
const reply = (answers, run = { status: 'ready', error: null }) => ({
  data: { run, answers },
});
const conflict = answer(1, 'conflict', {
  ask: true,
  asked: 12,
  options: [
    { answer: '30 days', title: 'Returns', url: 'https://acme.test/returns' },
    { answer: '14 days', title: '', url: null, conversation_id: 71 },
  ],
});
const missing = answer(2, 'missing', { ask: true });
const found = answer(3, 'found', {
  answer: 'Behind the shop.',
  sources: [{ title: 'Contact', url: 'https://acme.test/contact' }],
});
const live = answer(4, 'live');

let wrapper;
const reloadNeeds = vi.fn();
const mountPage = async first => {
  aiAgentAPI.answers.mockResolvedValue(first);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/accounts/:accountId/answers',
        name: 'ai_agent_answers',
        component: Answers,
      },
      {
        path: '/accounts/:accountId/connectors',
        name: 'ai_agent_connectors',
        component: Answers,
      },
    ],
  });
  await router.push('/accounts/1/answers');
  wrapper = mount(Answers, {
    global: {
      plugins: [router],
      directives: { tooltip: () => {} },
      stubs: { AgentPageHeader: true },
      provide: { aiAgent: { reloadNeeds, saveState: ref('idle') } },
    },
  });
  await flushPromises();
};
const button = label => wrapper.findAll('button').find(b => b.text() === label);
const ask = () => wrapper.find('[data-test="ask"]');

describe('Answers', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
  });

  it('starts empty, searches, and checks back until the search is done', async () => {
    await mountPage(reply([], null));
    expect(wrapper.find('[data-test="score"]').exists()).toBe(false);
    aiAgentAPI.searchAnswers.mockResolvedValue(
      reply([], { status: 'working', error: null })
    );
    await wrapper.find('[data-test="read-conversations"]').trigger('click');
    await wrapper.find('[data-test="find-answers"]').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.searchAnswers).toHaveBeenCalledWith({
      includeConversations: true,
    });
    expect(wrapper.find('[role="status"]').text()).toBe('Finding answers');

    aiAgentAPI.answers.mockResolvedValue(reply([found]));
    await vi.advanceTimersByTimeAsync(ANSWERS_POLL_MS);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Behind the shop.');
    expect(reloadNeeds).toHaveBeenCalled();
    aiAgentAPI.answers.mockClear();
    await vi.advanceTimersByTimeAsync(ANSWERS_POLL_MS * 3);
    expect(aiAgentAPI.answers).not.toHaveBeenCalled();
  });

  it('scores what it can answer and leaves live lookups out', async () => {
    await mountPage(reply([conflict, missing, found, live]));
    expect(wrapper.find('[data-test="score"]').text()).toBe('1 of 3');
    expect(wrapper.find('a[href="https://acme.test/contact"]').text()).toBe(
      'Contact'
    );
  });

  it('asks one question at a time, with where each suggestion came from', async () => {
    await mountPage(reply([conflict, missing]));
    expect(wrapper.findAll('[data-test="ask"]')).toHaveLength(1);
    expect(ask().text()).toContain('Question 1');
    expect(ask().text()).toContain('Asked by 12 customers');
    expect(wrapper.find('[data-test="left"]').text()).toBe('2 left');
    const teammate = ask().find('a[href*="conversations/71"]');
    expect(teammate.text()).toBe('Teammate’s reply');
    expect(wrapper.text()).not.toContain('Question 2');
  });

  it('saves a picked suggestion, changed or not, and moves on', async () => {
    await mountPage(reply([conflict, missing]));
    expect(button('Save answer').attributes('disabled')).toBeDefined();
    await ask().find('button[aria-pressed="false"]').trigger('click');
    expect(ask().find('textarea').element.value).toBe('30 days');
    await ask().find('textarea').setValue(' 30 days, unopened. ');
    aiAgentAPI.answerQuestion.mockResolvedValue(
      reply([
        { ...conflict, kind: 'answered', ask: false, answer: 'x', options: [] },
        missing,
      ])
    );
    await ask().find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.answerQuestion).toHaveBeenCalledWith(
      1,
      '30 days, unopened.',
      { test: false }
    );
    expect(ask().text()).toContain('Question 2');
    expect(ask().find('textarea').element.value).toBe('');
    expect(wrapper.text()).toContain('Your team');
    expect(reloadNeeds).toHaveBeenCalled();
  });

  it('skips to Missing answers, where it can still be answered', async () => {
    await mountPage(reply([missing]));
    aiAgentAPI.skipQuestion.mockResolvedValue(
      reply([{ ...missing, kind: 'skipped', ask: false }])
    );
    await button('Skip').trigger('click');
    await flushPromises();
    expect(ask().exists()).toBe(false);
    expect(wrapper.text()).toContain('Missing answers');
    await wrapper
      .find('[aria-label="Add answer: Question 2"]')
      .trigger('click');
    await wrapper.find('textarea').setValue('Yes.');
    aiAgentAPI.answerQuestion.mockResolvedValue(
      reply([{ ...missing, kind: 'answered', ask: false, answer: 'Yes.' }])
    );
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.answerQuestion).toHaveBeenCalledWith(2, 'Yes.', {
      test: false,
    });
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('puts a wrong answer right, and keeps the text when saving fails', async () => {
    await mountPage(reply([found]));
    await wrapper
      .find('[aria-label="Edit answer: Question 3"]')
      .trigger('click');
    expect(wrapper.find('textarea').element.value).toBe('Behind the shop.');
    await wrapper.find('textarea').setValue('Across the street.');
    aiAgentAPI.answerQuestion.mockRejectedValue({
      response: { data: { error: 'Delete a snippet first.' } },
    });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(alert).toHaveBeenCalledWith('Delete a snippet first.');
    expect(wrapper.find('textarea').element.value).toBe('Across the street.');
  });

  it('shows an answer marked wrong with its chats, and keeps it as a test', async () => {
    const wrong = answer(5, 'missing', {
      ...{ ask: true, wrong: true, answer: 'Shipping is free.', chats: [71] },
      options: [
        {
          ...{ answer: 'It costs $5.', title: 'Ana', url: null },
          conversation_id: 71,
        },
      ],
    });
    await mountPage(reply([wrong]));
    expect(ask().text()).toContain('Marked wrong');
    expect(ask().text()).toContain('Chat #71');
    expect(ask().text()).toContain('Suggested by Ana');
    expect(button('It’s right')).toBeDefined();
    aiAgentAPI.answerQuestion.mockResolvedValue({
      data: {
        ...reply([{ ...wrong, kind: 'answered', ask: false }]).data,
        notice: 'The answer is saved. You can keep 50 test questions.',
      },
    });
    await ask().find('button[aria-pressed="false"]').trigger('click');
    await ask().find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.answerQuestion).toHaveBeenCalledWith(5, 'It costs $5.', {
      test: true,
    });
    expect(alert).toHaveBeenCalledWith(
      'The answer is saved. You can keep 50 test questions.'
    );
  });

  it('says why a search failed or could not start', async () => {
    await mountPage(
      reply([], { status: 'failed', error: 'Magpie couldn’t finish.' })
    );
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Magpie couldn’t finish.'
    );
    aiAgentAPI.searchAnswers.mockRejectedValue({
      response: { data: { error: 'Add a website first.' } },
    });
    await wrapper.find('[data-test="find-answers"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toBe('Add a website first.');
  });
});
