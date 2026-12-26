import { features, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { scene, useCasePage } from './_shared.mjs';
import { contactCard, handoffCard, inboxScene, knowledgeCard, pageCard, ruleCard } from './_visuals.mjs';

const LEDGERLY = { title: 'Ledgerly', color: '#0b8168' };

const ROWS = [
  { name: 'Elena Rossi', color: '#7048e8', ch: 'chat', time: '2m', text: "How do I add my accountant? She's outside our company", pills: [V.STATUS.solved] },
  { name: 'Tomas Berg', color: '#1971c2', ch: 'email', time: '8m', text: 'We renew in March. Can we talk about seats?', pills: [V.STATUS.handed] },
  { name: 'Aisha Khan', color: '#e8590c', ch: 'chat', time: '14m', text: 'Where do I import last year\'s invoices?', pills: [V.STATUS.solved] },
  { name: 'Chris Yoon', color: '#0ca678', ch: 'chat', time: '31m', text: 'Export stops at 10k rows', pills: [V.STATUS.drafted] },
];

const inbox = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Elena Rossi',
    ch: 'chat',
    badges: [V.pill('Signed in', 'green', 'dot')],
    messages: [
      V.msgIn("How do I add my accountant? She's outside our company.", 'Elena Rossi · Website chat'),
      V.msgOut("Open Settings, choose Team, then press Invite. Pick the Guest role for people outside your company, and she'll only see what you share.", 'Magpie'),
      V.msgIn('Found it, thanks! And where do I import old invoices?', 'Elena'),
      V.msgOut('Under Invoices, press Import and add a CSV file. The template on that page shows the columns you need.', 'Magpie'),
    ],
    footer: V.composer(),
  },
  side: {
    title: 'Contact',
    right: '',
    cards: [
      contactCard({ name: 'Elena Rossi', color: '#7048e8', ch: 'chat', sub: 'Brightmoor Studio', kv: [['Plan', 'Team'], ['Customer since', 'This month'], ['Seats', '6']] }),
      V.sources([{ icon: 'book', name: 'Invite people', sub: 'Help center', tag: 'Article' }, { icon: 'book', name: 'Import invoices', sub: 'Help center', tag: 'Article' }]),
    ],
  },
});

export default useCasePage({
  path: '/use-cases/customer-success/',
  title: 'AI agent for customer success',
  description: 'An AI agent for customer success teams. Magpie answers setup and how-to questions from your own guides, and sends renewals and cancellations to your team.',
  crumb: 'Customer success',
  heroCopy: {
    title: 'An AI agent that <em>helps new customers get started</em>',
    lead: "Magpie answers setup and how-to questions inside your product, with the steps from your own guides. It sends renewals, cancellations and important accounts to the person on your team who looks after them.",
  },
  tone: 'lilac',
  brand: LEDGERLY,
  chats: [
    { tab: 'Setup', icon: 'wrench', name: 'Elena', ch: 'chat', q: 'How do I add a teammate?', source: ['book', 'Invite people to your team'], a: "Open Settings, choose Team, then press Invite. They'll get an email with a link to join.", result: 'Checked against your guides' },
    { tab: 'How-to', icon: 'book', name: 'Aisha', ch: 'chat', q: "Where do I import last year's invoices?", source: ['book', 'Import invoices'], a: 'Under Invoices, press Import and add a CSV file. The template on that page shows the columns you need.', result: 'Checked against your guides' },
    { tab: 'Renewal', icon: 'hand', name: 'Tomas', ch: 'email', q: 'We renew in March. Can we talk about seats?', source: ['star', 'Renewals go to a person'], a: "Of course. I'm passing this to your account manager, and they'll reply here.", result: 'Sent to Customer success', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for customer success teams</em>',
  jobs: [
    { icon: 'wrench', title: 'Helps new customers set up', text: 'Gives the steps from your guides, inside your product, when a new customer gets stuck.', asks: ['How do I add a teammate?', 'How do I import my data?'] },
    { icon: 'book', title: 'Answers how-to questions', text: 'Explains features from your docs at any hour, so your team has more time for the accounts that need them.', asks: ['Where do I export a report?', 'Can guests see invoices?'] },
    { icon: 'star', title: 'Sends key accounts to a person', text: 'You choose which customers and topics always go to your team, such as renewals and cancellations.', asks: ['Can we talk about seats?', 'We want to cancel.'] },
  ],
  answers: [['How do I add a teammate?', 'book', 'Help center'], ['How do I import my data?', 'globe', 'Docs site'], ['What does a guest see?', 'book', 'Help center'], ['Where do I start?', 'file', 'Onboarding guide'], ['Is this bug being fixed?', 'linear', 'Linear', 'beta']],
  team: [['swap', 'Renewals and plan changes', "Magpie can't change a plan, so your team takes these."], ['user', 'Customers who want to leave', 'They get a real conversation with a person.'], ['star', 'Accounts you choose', 'For example, everyone on your Enterprise plan.'], ['search', "Questions your guides don't cover", 'You also see which guide is missing.']],
  stories: [
    {
      tab: 'Add a teammate',
      customer: ['Elena Rossi', 'chat'],
      q: 'How do I add a teammate?',
      look: ['book', 'file'],
      seen: 'Your guide has the steps for inviting people.',
      screen: pageCard({ url: "help.ledgerly.com", label: "Help center", title: "Invite people to your team", paras: ["Open Settings, choose Team, then <span class=\"ui-mark\">press Invite</span>. They get an email with a link to join."] }),
      facts: ['Invite is under Settings, Team', 'The teammate gets an email with a link'],
      a: "Open Settings, choose Team, then press Invite. They'll get an email with a link to join.",
    },
    {
      tab: 'Import problem',
      customer: ['Aisha Bello', 'chat'],
      q: 'My import stops at 500 rows. What am I doing wrong?',
      look: ['linear', 'book'],
      seen: 'Your engineers already have an open issue about large imports.',
      screen: V.linearIssue({ id: 'LED-398', title: 'Import stops at 500 rows' }),
      facts: ['The import bug is known', 'A fix is planned for this week'],
      a: "You're not doing anything wrong. It's a known bug, and the fix is planned for this week. Until then, try smaller files.",
    },
    {
      tab: 'Renewal',
      customer: ['Tomas Novak', 'email'],
      q: 'We renew in March. Can we talk about seats?',
      asked: 'You chose to send every renewal to the person who looks after the account.',
      a: "Of course. I'm passing this to your account manager, and they'll reply here.",
      person: { name: 'Grace Liu', team: 'Customer success', why: 'Grace sees the plan, the number of seats and the renewal date.', note: 'Renews in March, on 40 seats today. Tomas wants to talk about the number of seats.', reply: 'Hi Tomas, good to hear from you. How many people use it every week at the moment?' },
    },
  ],
  body: [
    split({
      title: 'Answer setup questions <em>inside your product</em>',
      lead: "Put the chat inside your product, and new customers can ask without leaving the page. Magpie turns your guides into short steps they can follow right away.",
      ticks: [
        '<b>First steps,</b> like inviting people and importing data',
        '<b>How-to questions,</b> answered from your docs',
        '<b>In any time zone,</b> including the ones your team sleeps through',
      ],
      visual: stage({ tone: 'mint', content: knowledgeCard({ rows: [['book', 'Getting started', '12 articles', 'Synced'], ['globe', 'docs.ledgerly.com', '44 pages', 'Read daily'], ['file', 'Onboarding guide.pdf', '18 pages', 'Ready']] }) }),
    }),
    split({
      flip: true,
      title: 'Send important accounts <em>to the right person</em>',
      lead: "Some conversations should always go to a person, such as renewals and cancellations. You choose the accounts and topics, and Magpie passes those chats on straight away.",
      ticks: [
        '<b>By customer,</b> like everyone on the Enterprise plan',
        '<b>By topic,</b> like renewals, seats and leaving',
        '<b>With a priority,</b> so the urgent ones rise to the top',
      ],
      visual: stage({
        content: pair(
          ruleCard({ title: 'Key accounts', ifs: ['Plan is Enterprise'], thens: ['Assign to Customer success', 'Priority: High'] }),
          handoffCard({ team: 'Customer success', text: 'Renews in March and wants to talk about seats. Currently on 40, may need fewer.', assignee: 'Grace Liu', color: '#0b7285', priority: 'High' }),
        ),
      }),
    }),
    scene({
      tone: 'lilac',
      title: "See each customer's plan and history <em>beside the chat</em>",
      lead: "Plan, company and past conversations sit beside every chat. So when your team joins, they know if it's someone's first week or their third year.",
      screen: inbox,
      items: [
        ['Your own fields', 'Like plan, seats and start date.'],
        ['One history', 'Across chat, email and messages.'],
        ['Notes for the team', 'That the customer never sees.'],
      ],
    }),
  ],
  faqTitle: 'Questions from <em>success teams</em>',
  faqItems: [
    ['Can Magpie see what a customer did in our product?', "No. It knows what you pass in, like their plan or start date, and what they've written before."],
    ['Can it change a plan or cancel an account?', 'No. It explains how, or hands the chat to the person who looks after that account.'],
    ['Can some customers always get a person?', 'Yes. Add a rule for those accounts, and Magpie stays out of their chats.'],
    ['Does it work inside our app?', 'Yes. Add the chat to your web app the same way you\'d add it to your website. Customers who are signed in are recognized with a secure check.'],
  ],
  close: { title: 'Try Magpie <em>with your onboarding guides</em>', lead: 'Add your docs, ask Magpie what new customers ask, and check its answers before customers see them.' },
});
