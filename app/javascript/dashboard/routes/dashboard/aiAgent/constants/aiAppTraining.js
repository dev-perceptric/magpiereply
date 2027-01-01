// The jobs on the Train with ChatGPT or Claude page, in the order that works best, with the prompt for each.
// The prompts are in English because an AI app reads them; each one tells it to write for the team's own customers.

export const AI_APPS = ['claude', 'claude_code', 'chatgpt'];
export const AI_APP_ICONS = {
  claude: 'i-lucide-message-circle',
  claude_code: 'i-lucide-square-terminal',
  chatgpt: 'i-lucide-clipboard-paste',
};
// ChatGPT only takes a sign-in, and the server lets in claude.ai alone by default (MCP_CLIENT_HOSTS), so its answers
// are pasted in.
export const needsPaste = app => app === 'chatgpt';

// One example for each part of the setup, so an app without a connection knows the exact fields.
// agent/test/drafting-suggest.test.ts sends these to the server, so they can't drift from its rules.
export const SAMPLE_CHANGES = {
  basics: { op: 'update', value: { tone: 'warm', length: 'short' } },
  agent: {
    op: 'update',
    value: {
      persona: 'A calm, friendly baker who gives straight answers.',
      company_summary:
        'Maple Street Bakery sells bread and cakes in Portland. Customers order online or visit the shop.',
    },
  },
  guidance: {
    op: 'add',
    value: {
      title: 'Ask about allergies',
      text: 'Before you suggest a cake, ask if anyone has a food allergy.',
      category: 'clarification',
      when: 'The customer wants help choosing a cake',
      weight: 'high',
    },
  },
  observations: {
    op: 'add',
    value: {
      title: 'Late order',
      condition: 'The customer says an order is late or missing.',
    },
  },
  saved_replies: {
    op: 'add',
    value: {
      text: "I'm sorry your order is late. Let me find out where it is.",
    },
  },
  glossary: {
    op: 'add',
    value: {
      term: 'Crumb Club',
      meaning: 'Our monthly bread subscription.',
      synonyms: ['bread box', 'subscription'],
    },
  },
  escalation: {
    op: 'add',
    value: { text: 'The customer says they had an allergic reaction.' },
  },
  procedures: {
    op: 'add',
    value: {
      title: 'Change an order',
      when: 'The customer wants to change an order they already placed',
      steps: [
        { id: 's1', kind: 'instruction', text: 'Ask for the order number.' },
        {
          id: 's2',
          kind: 'condition',
          text: 'The pickup is more than 24 hours away',
          then: [
            {
              id: 's2a',
              kind: 'instruction',
              text: 'Ask what they would like to change.',
            },
          ],
          otherwise: [
            {
              id: 's2b',
              kind: 'end',
              text: 'Say kindly that baking has started, so the order is set.',
            },
          ],
        },
        {
          id: 's3',
          kind: 'hand_off',
          text: 'Pass the chat to the team with the order number and the change.',
        },
      ],
    },
  },
  tests: {
    op: 'add',
    value: {
      question: 'Can I change my cake order for tomorrow morning?',
      expected:
        'Says orders can change until 24 hours before pickup, so this one is set. Stays kind.',
    },
  },
};

export const JOBS = [
  {
    key: 'about',
    icon: 'i-lucide-store',
    sections: ['basics', 'agent'],
    routes: ['ai_agent_agent'],
    prompt: `Interview me about my business, one short question at a time, eight questions at most. Find out what we sell, who our customers are, where we work, how we like to sound, and what we'd never want to say to a customer.

Then write:
- persona: how the agent should come across, in two or three sentences.
- company_summary: what we do and who we help, in plain words.
- tone: warm, neutral or formal.
- length: short, standard or long.

Leave prices, opening hours and delivery times out of the summary. Those change, so they belong in our content.`,
  },
  {
    key: 'facts',
    icon: 'i-lucide-book-open',
    // Content isn't something an AI app can change, so a person adds these notes.
    sections: [],
    routes: ['ai_agent_content', 'ai_agent_answers'],
    prompt: `Help me write down the facts customers ask about. Interview me, one question at a time, about prices, opening hours, delivery, returns, payment and anything else people often ask us.

Then write one short note for each topic:
- A title that sounds like the customer's question, 120 characters at most.
- The answer in plain words, 5,000 characters at most.

Use only what I told you. If something is missing or unclear, list it as a question for me. Show me the notes here as plain text, so I can copy each one into MagpieReply myself.`,
  },
  {
    key: 'policies',
    icon: 'i-lucide-compass',
    sections: ['guidance'],
    routes: ['ai_agent_guidance'],
    prompt: `Help me write policies for the agent. A policy tells it how to behave, the way I'd brief a new teammate.

First, ask me one question at a time about:
- what it should never promise
- what it should ask before it answers
- how to handle discounts, refunds and complaints
- what to do with spam or rude messages

Then write 5 to 12 policies. Cover one idea in each, and keep each one under 400 characters. Say when it applies, or leave "when" empty if it applies to every chat. Use high weight only for policies where a slip would cost us money or trust.

Leave facts such as prices out of policies. Those belong in our content, where replies are checked against them.`,
  },
  {
    key: 'handoffs',
    icon: 'i-lucide-arrow-up-right',
    sections: ['escalation'],
    routes: ['ai_agent_escalation'],
    prompt: `Help me decide when the agent should pass a chat to a person.

Ask me, one question at a time, about safety, legal questions, money, angry customers, account problems, and anything only a person here can decide.

Then write 4 to 8 situations, one sentence each, starting with "The customer". Be specific, so ordinary questions don't get passed along by mistake.`,
  },
  {
    key: 'procedures',
    icon: 'i-lucide-list-checks',
    sections: ['procedures'],
    routes: ['ai_agent_procedures'],
    prompt: `Help me write a procedure, which is a set of steps the agent follows in order for one task.

Ask me which task customers bring us most often, such as a return or a changed order. Then walk through it with me one step at a time: what we ask for, what we check, what happens in each case, and when a person takes over.

Use instruction steps for what to say or ask, condition steps for an if, hand_off to pass the chat to a person, and end to finish. Give each step its own id. Branches can go one level deep. Leave out steps that look something up in another app, because I add those myself.

Write one procedure, check it with me, then ask if I want another.`,
  },
  {
    key: 'words',
    icon: 'i-lucide-book-a',
    sections: ['glossary'],
    routes: ['ai_agent_glossary'],
    prompt: `Help me build a glossary, so the agent understands the words our customers use.

Ask me for our product names, plan names, short forms and nicknames. Then write up to 20 terms. Give each one a short meaning and the other words people use for it. Skip everyday words that anyone would understand.`,
  },
  {
    key: 'replies',
    icon: 'i-lucide-quote',
    sections: ['saved_replies'],
    routes: ['ai_agent_saved_replies'],
    prompt: `Help me write saved replies. The agent sends these word for word, so they need to sound exactly like us.

Ask me to paste two or three real replies we're proud of, with names and personal details taken out. Ask which moments need careful wording, such as a late order or a mistake on our side.

Then write 3 to 8 replies. Keep each under 400 characters. Don't add facts that can change, and don't use curly brackets.`,
  },
  {
    key: 'situations',
    icon: 'i-lucide-eye',
    sections: ['observations'],
    routes: ['ai_agent_observations'],
    prompt: `Help me write observations. An observation is a situation the agent watches for, and a policy can then apply only when it happens.

Ask me which situations call for different treatment, such as an upset customer, a possible refund or a very large order.

Then write 3 to 8. Give each a short title and one sentence that describes what the customer says or does. Make them easy to tell apart.`,
  },
  {
    key: 'tests',
    icon: 'i-lucide-flask-conical',
    sections: ['tests'],
    routes: ['ai_agent_tests', 'ai_agent_playground'],
    prompt: `Help me write test questions, so I can check the agent before customers meet it.

Ask me for the ten questions we hear most. Then write at least 15 tests in the words real customers use:
- most on everyday questions
- a few that are vague, misspelled or ask two things at once
- a few the agent should pass to a person
- two where the right answer is that we don't offer it

For each one, write what a good answer says. Use only facts I gave you, and ask me about anything you're not sure of.`,
  },
  {
    key: 'checkup',
    icon: 'i-lucide-search-check',
    sections: [
      'basics',
      'agent',
      'guidance',
      'observations',
      'saved_replies',
      'glossary',
      'escalation',
      'procedures',
      'tests',
    ],
    routes: [],
    // It reads the whole setup, so it needs a connection.
    needsConnection: true,
    prompt: `Look over our whole setup, the way a careful teammate would.

Look for policies that clash or repeat each other, wording that's vague, facts that belong in our content, tasks with no clear handoff, and common questions with no test.

List what you found, with the most important first. For each one, say what could go wrong with a customer and how you'd fix it. Suggest only the fixes I agree to. Change the items we have where you can, so we don't end up with two of the same.`,
  },
];

const CONNECTED_START =
  "You're helping me train Magpie, our customer service AI agent in MagpieReply. Use the MagpieReply connector. Start with get_train, so you know what we already have.";
const PASTED_START =
  "You're helping me train Magpie, our customer service AI agent in MagpieReply. You can't see what's already there, so ask me if you need to know.";
const SHARED_RULES =
  'Write in the language our customers use, in plain words. Never make up a fact about our business. Ask me when you need one.';
const CONNECTED_END =
  "Show me everything in plain words first. When I say yes, send it with propose_changes, and give each change a one-sentence reason. Then tell me how many were saved, how many were left out, and the review link. Nothing is live until I review it and publish, so please don't say that it is.";

const sampleFor = section => ({
  section,
  ...SAMPLE_CHANGES[section],
  reason: 'Why this helps, in one sentence.',
});
const pastedEnd = sections =>
  [
    'Show me everything in plain words first. When I say yes, give me the final answer as one JSON code block, with nothing else in it. I will paste it into MagpieReply.',
    'Use this format exactly. Keep the field names as they are, and put 50 changes in it at most:',
    JSON.stringify(
      { note: 'What this is for.', changes: sections.map(sampleFor) },
      null,
      2
    ),
  ].join('\n\n');

export const promptFor = (job, app) => {
  const isPasted = needsPaste(app);
  const parts = [
    isPasted ? PASTED_START : CONNECTED_START,
    job.prompt,
    SHARED_RULES,
  ];
  // The facts job has nothing to send, so its own prompt says how to finish.
  if (job.sections.length)
    parts.push(isPasted ? pastedEnd(job.sections) : CONNECTED_END);
  return parts.join('\n\n');
};

export const jobsFor = app =>
  JOBS.filter(job => !(needsPaste(app) && job.needsConnection));
export const jobForRoute = name =>
  JOBS.find(job => job.routes.includes(name)) ?? null;

export const CHECK_PROMPT =
  'Use the MagpieReply connector to read our setup with get_train. Then tell me, in one sentence each, what tone Magpie uses and how many policies it has. Please change nothing.';
