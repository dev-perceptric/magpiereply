import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import en from 'dashboard/i18n/locale/en/aiAgent.json';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import { routes } from '../aiAgent.routes';
import {
  AI_APPS,
  JOBS,
  jobsFor,
  promptFor,
  SAMPLE_CHANGES,
} from '../constants/aiAppTraining';
import { PAGE_ICONS } from '../constants/pageIcons';
import { GUIDE_STEPS, PAGE_GUIDES } from '../constants/pageGuides';
import { AI_SECTIONS } from '../constants/drafting';
import { readAiAnswer } from '../helpers/aiAppAnswer';
import TrainWithAi from '../pages/TrainWithAi.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({
  default: { mcpKeys: vi.fn(), pasteChangeSet: vi.fn() },
}));

const page = { template: '<div />' };
const ANSWER = {
  note: 'Handoffs',
  changes: [{ section: 'escalation', ...SAMPLE_CHANGES.escalation }],
};

const mountAt = async (component, name, { query = {}, ...options } = {}) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: Object.keys(PAGE_ICONS).map(route => ({
      name: route,
      path: `/:accountId/${route}/:setId?`,
      component: page,
    })),
  });
  await router.push({ name, params: { accountId: 7 }, query });
  const wrapper = mount(component, {
    global: {
      plugins: [router],
      provide: { aiAgent: {} },
      stubs: { TeleportWithDirection: { template: '<div><slot /></div>' } },
    },
    ...options,
  });
  await flushPromises();
  return { wrapper, router };
};
const mountGuide = query =>
  mountAt(TrainWithAi, 'ai_agent_train_with_ai', { query });
const choose = (wrapper, name) =>
  wrapper
    .findAll('[role="radio"]')
    .find(choice => choice.text().startsWith(name))
    .trigger('click');
const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text() === text);
const openJob = wrapper =>
  wrapper.find('[data-test="jobs"] [aria-expanded="true"]');

describe('Train with ChatGPT or Claude', () => {
  beforeEach(() => {
    localStorage.clear();
    aiAgentAPI.pasteChangeSet.mockReset();
    aiAgentAPI.mcpKeys.mockResolvedValue({
      data: { keys: [], url: 'https://agent.example.com/mcp' },
    });
  });

  it('shows how to connect Claude, with the address to paste', async () => {
    const { wrapper } = await mountGuide();
    expect(wrapper.text()).toContain('https://agent.example.com/mcp');
    expect(wrapper.text()).toContain('Create key');
    expect(wrapper.find('#ai-app-answer').exists()).toBe(false);
  });

  it('gives Claude Code one command, with a place for the key', async () => {
    const { wrapper } = await mountGuide();
    await choose(wrapper, 'Claude Code');
    await flushPromises();
    expect(wrapper.text()).toContain(
      'magpiereply https://agent.example.com/mcp --header "Authorization: Bearer YOUR_KEY"'
    );
  });

  it('asks for no connection with ChatGPT, and remembers the pick', async () => {
    const { wrapper } = await mountGuide();
    await choose(wrapper, 'ChatGPT');
    expect(wrapper.find('#ai-app-answer').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('Create key');
    expect(wrapper.text()).not.toContain('Ask for a check-up');

    const again = await mountGuide();
    expect(again.wrapper.find('#ai-app-answer').exists()).toBe(true);
  });

  it('opens the job for the page someone came from', async () => {
    const { wrapper } = await mountGuide({ job: 'procedures' });
    expect(openJob(wrapper).text()).toContain(
      'Write the steps for common tasks'
    );
  });

  it('keeps count of the jobs that are done', async () => {
    const { wrapper } = await mountGuide();
    expect(wrapper.text()).toContain('0 of 10 done');
    await wrapper.find('input[type="checkbox"]').trigger('change');
    expect(wrapper.text()).toContain('1 of 10 done');

    const again = await mountGuide();
    expect(again.wrapper.text()).toContain('1 of 10 done');
    expect(openJob(again.wrapper).text()).toContain('Write down the facts');
  });

  it('sends a pasted answer and opens its review', async () => {
    aiAgentAPI.pasteChangeSet.mockResolvedValue({
      data: { set: { id: 12 }, saved: 1, dropped: 0 },
    });
    const { wrapper, router } = await mountGuide();
    await choose(wrapper, 'ChatGPT');
    await wrapper
      .find('#ai-app-answer')
      .setValue(`Here you go!\n\`\`\`json\n${JSON.stringify(ANSWER)}\n\`\`\``);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(aiAgentAPI.pasteChangeSet).toHaveBeenCalledWith(ANSWER);
    expect(router.currentRoute.value.name).toBe('ai_agent_review');
    expect(router.currentRoute.value.params.setId).toBe('12');
  });

  it('says what to do about an answer it cannot read or use', async () => {
    const { wrapper } = await mountGuide();
    await choose(wrapper, 'ChatGPT');
    await wrapper.find('#ai-app-answer').setValue('Sure, I can help!');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('[role="alert"]').text()).toContain('one JSON code');
    expect(aiAgentAPI.pasteChangeSet).not.toHaveBeenCalled();

    aiAgentAPI.pasteChangeSet.mockRejectedValue({
      response: { data: { error: 'Too many wait.' } },
    });
    await wrapper.find('#ai-app-answer').setValue(JSON.stringify(ANSWER));
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').text()).toBe('Too many wait.');
  });
});

describe('the prompts', () => {
  it('cover every part of the setup, for both kinds of app', () => {
    expect(Object.keys(SAMPLE_CHANGES).sort()).toEqual([...AI_SECTIONS].sort());
    AI_APPS.forEach(app => {
      const covered = new Set(jobsFor(app).flatMap(job => job.sections));
      expect([...covered].sort()).toEqual([...AI_SECTIONS].sort());
    });
  });

  it('show ChatGPT an answer that can be pasted back', () => {
    jobsFor('chatgpt')
      .filter(job => job.sections.length)
      .forEach(job => {
        const prompt = promptFor(job, 'chatgpt');
        expect(prompt).not.toContain('propose_changes');
        expect(
          readAiAnswer(prompt, 'x').changes.map(change => change.section)
        ).toEqual(job.sections);
      });
  });

  it('send Claude through the connector', () => {
    expect(promptFor(JOBS[0], 'claude')).toContain('propose_changes');
    expect(promptFor(JOBS[0], 'claude')).toContain('get_train');
  });
});

describe('readAiAnswer', () => {
  it('reads an object, a bare list and text around it', () => {
    expect(readAiAnswer(JSON.stringify(ANSWER), 'x')).toEqual(ANSWER);
    expect(readAiAnswer(JSON.stringify(ANSWER.changes), 'Pasted')).toEqual({
      note: 'Pasted',
      changes: ANSWER.changes,
    });
    expect(readAiAnswer(`Done: ${JSON.stringify(ANSWER)} Enjoy.`, 'x')).toEqual(
      ANSWER
    );
  });

  it('takes the last block, and gives nothing for anything else', () => {
    const first = '```json\n{"changes":[{"section":"basics"}]}\n```';
    const last = `\`\`\`\n${JSON.stringify(ANSWER)}\n\`\`\``;
    expect(readAiAnswer(`${first}\nFixed:\n${last}`, 'x')).toEqual(ANSWER);
    ['', 'hello', '{}', '[]', '[1]', '{"changes":[{}]}', 'null'].forEach(text =>
      expect(readAiAnswer(text, 'x')).toBeNull()
    );
  });
});

describe('page guides', () => {
  const pages = routes
    .flatMap(route => [route, ...(route.children ?? [])])
    .flatMap(route => [route, ...(route.children ?? [])])
    .filter(route => route.component && PAGE_ICONS[route.name])
    .map(route => route.name);
  // The guide itself, and the list of agents, which has its own header.
  const WITHOUT = ['ai_agent_train_with_ai', 'ai_agent_agents'];

  it('every page has one, with all its words', () => {
    expect(pages.length).toBeGreaterThan(30);
    pages
      .filter(name => !WITHOUT.includes(name))
      .forEach(name => {
        const words = en.AI_AGENT.PAGE_GUIDES[PAGE_GUIDES[name]];
        ['WHAT', ...GUIDE_STEPS, 'TIP'].forEach(part =>
          expect(words?.[part], `${name} ${part}`).toBeTruthy()
        );
      });
  });

  it('opens from the header and leads to the matching job', async () => {
    const { wrapper } = await mountAt(AgentPageHeader, 'ai_agent_guidance', {
      props: { title: 'Policies' },
    });
    await button(wrapper, 'Guide').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Policies tell Magpie how to behave');
    const link = wrapper
      .findAll('a')
      .find(item => item.text() === 'Do this with ChatGPT or Claude');
    expect(link.attributes('href')).toContain('job=policies');
  });

  it('offers no AI app job where there is none', async () => {
    const { wrapper } = await mountAt(AgentPageHeader, 'ai_agent_spend', {
      props: { title: 'Spend' },
    });
    await button(wrapper, 'Guide').trigger('click');
    await flushPromises();
    expect(wrapper.text()).not.toContain('Do this with ChatGPT or Claude');
  });
});
