import { features, pair, split, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, useCasePage } from './_shared.mjs';
import { chatWidget, handoffCard, inboxScene, knowledgeCard, ruleCard, threadWindow } from './_visuals.mjs';

// Ledgerly is the software company in the homepage demo.
const LEDGERLY = { title: 'Ledgerly', color: '#0b8168' };

const ROWS = [
  { name: 'Dana Ruiz', color: '#2b8a3e', ch: 'email', time: '9m', text: 'Why did our bill go up this month?', pills: [V.STATUS.drafted] },
  { name: 'Alex Kim', color: '#5f3dc4', ch: 'chat', time: '1m', text: 'CSV export has been broken since yesterday', pills: [V.STATUS.solved] },
  { name: 'Chris Wong', color: '#e67700', ch: 'chat', time: '17m', text: 'Do you support SSO with Okta?', pills: [V.STATUS.solved] },
  { name: 'Morgan Bell', color: '#a61e4d', ch: 'email', time: '28m', text: 'Can you sign our custom data processing agreement?', pills: [V.STATUS.handed] },
  { name: 'Ravi Shah', color: '#1971c2', ch: 'chat', time: '40m', text: 'How do I add a teammate as a viewer?', pills: [V.STATUS.solved] },
  { name: 'Elena Petrova', color: '#0b7285', ch: 'email', time: '1h', text: 'We need a custom invoice for our legal team', pills: [V.STATUS.handed, V.STATUS.vip] },
];

const billingScene = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Dana Ruiz',
    ch: 'email',
    badges: [V.pill('Billing', 'blue'), V.pill('Enterprise', 'dark')],
    messages: [
      V.msgIn('Hi, why did our bill go up this month?', 'Dana Ruiz · Email · dana@acme.example'),
      V.draft({
        text: 'Your November charge is $348, up from $261 in October. A teammate from Billing can walk you through the change.',
        sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'How seats are billed' }],
      }),
    ],
    footer: V.composer(),
  },
  side: {
    cards: [
      V.stripeCharges({ customer: 'dana@acme.example', rows: [['Team plan', 'Nov 1', '$348.00', 'Paid', false], ['Team plan', 'Oct 1', '$261.00', 'Paid', false]] }),
      V.factCheck({ claims: [['November charge was $348', true], ['October charge was $261', true]] }),
    ],
  },
  minHeight: 520,
});

export default useCasePage({
  path: '/b2b-software/',
  title: 'AI agent for B2B software',
  description: 'An AI agent for software companies. Magpie answers how-to, pricing and billing questions from your docs, checks Linear for known bugs, and passes the rest to your team.',
  crumb: 'B2B software',
  heroCopy: {
    title: 'An AI agent for software <em>support and sales</em>',
    lead: "Magpie answers how-to, pricing and billing questions from your docs and website. It can also check Linear for known bugs and Stripe for charges, and it sends everything else to the right person on your team.",
  },
  tone: 'gray',
  brand: LEDGERLY,
  chats: [
    { tab: 'How-to', icon: 'book', name: 'Chris', ch: 'chat', q: 'Do you support SSO with Okta?', source: ['book', 'Set up SSO'], a: 'Yes. SSO with Okta is on the Business plan. You can set it up under Settings, then Security, then SSO.', result: 'Checked against your docs' },
    { tab: 'Known bug', icon: 'bug', name: 'Alex', ch: 'chat', q: 'Our CSV export has been broken since yesterday.', source: ['linear', 'Linear issues'], a: 'This is a known bug, and the fix is planned for this week. Exporting one month at a time works until then.', result: 'Checked against the issue in Linear' },
    { tab: 'Needs a person', icon: 'hand', name: 'Dana', ch: 'email', q: 'We need a custom invoice for our legal team.', source: ['search', 'No answer in your docs'], a: "I'm passing this to our billing team. They'll reply to you here.", result: 'Sent to Billing with a summary', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for software companies</em>',
  jobs: [
    { icon: 'tag', title: 'Answers buyers on your website', text: 'Explains plans, limits, security and integrations from your pricing page and docs, and passes demo requests to sales.', asks: ['Can our accountant log in for free?', 'Do you work with Okta?'] },
    { icon: 'book', title: 'Helps users with your product', text: 'Turns your docs into short steps, inside your app or by email, and shows which article each answer came from.', asks: ['How do I invite my team?', 'Where do I import invoices?'] },
    { icon: 'bug', title: 'Checks bugs and charges', text: 'With Linear connected, it tells users if a bug is known. With Stripe connected, it explains the charges on their account.', asks: ['Export stopped working.', 'Why were we billed twice?'] },
  ],
  answers: [['Do you support SSO?', 'book', 'Help center'], ['How do I invite my team?', 'globe', 'Docs site'], ['What does the Team plan include?', 'globe', 'Pricing page'], ['Is this export bug known?', 'linear', 'Linear', 'beta'], ['Why were we charged $49 twice?', 'stripe', 'Stripe', 'beta']],
  team: [['dollar', 'Refunds, invoices and contracts', 'Billing gets the chat with the account details.'], ['bug', 'New bugs', "If Linear has no matching issue, your team gets the user's report."], ['users', 'Demos and larger deals', 'Sales gets what the buyer asked and what they need.'], ['search', "Questions your docs don't cover", 'You also see which article is missing.']],
  follow: { name: 'Chris Wong', ch: 'chat', q: 'Do you support SSO with Okta?', sources: [{ icon: 'book', name: 'Set up SSO', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'Plans and pricing', sub: 'ledgerly.com/pricing', tag: 'Page' }], claims: ['SSO works with Okta', 'It comes with the Business plan', 'Found under Settings, Security'], a: 'Yes. SSO with Okta is on the Business plan. You can set it up under Settings, then Security, then SSO.', team: 'Sales', summary: 'Chris is on the Team plan and wants to talk about moving 40 people to Business for SSO.' },
  body: [
    beforeTheyBuy({
      title: 'Answer pricing and product questions <em>before a demo</em>',
      lead: 'Magpie answers questions about plans, limits and features from your own website. When a buyer wants to talk or asks for a demo, it passes the chat to your sales team.',
      ticks: [
        '<b>Plans, limits and trials,</b> from your pricing page',
        '<b>Security and integrations,</b> from your docs',
        '<b>Demo requests</b> sent to sales, with what they need',
      ],
      visual: stage({
        content: pair(
          chatWidget({ ...LEDGERLY, messages: [['c', 'Can our accountant log in without paying for a seat?'], ['m', "Yes. Guests are free on every plan, and they only see what you share with them.", 'Magpie · Pricing page']] }),
          handoffCard({ team: 'Sales', text: 'Asked about guest access and invoice approvals. Team of 40, using spreadsheets today. Wants a demo.', assignee: 'Dana Kim', color: '#0b7285' }),
        ),
      }),
    }),
    split({
      title: 'Answer how-to questions <em>from your docs</em>',
      lead: 'Magpie reads your help center, docs site and files, and answers setup and how-to questions with the article it used.',
      ticks: [
        '<b>Docs sites</b> up to 50 pages, read again every day',
        '<b>Help center articles</b>, read again every 15 minutes',
        '<b>PDF, Word and Markdown files</b> up to 20 MB',
        '<b>Every answer</b> lists the article behind it',
      ],
      link: ['How knowledge works', '/features/knowledge/'],
      visual: stage({
        tone: 'mint',
        content: pair(
          knowledgeCard({ rows: [['book', 'Help center', 'Read every 15 minutes', 'Synced 4 min ago'], ['globe', 'docs.ledgerly.com', '50 pages', 'Read daily'], ['file', 'security-overview.pdf', 'PDF', 'Ready']] }),
          threadWindow({
            thread: {
              name: 'Chris Wong',
              ch: 'chat',
              badges: [V.pill('Signed in', 'green', 'dot')],
              messages: [
                V.msgIn('Do you support SSO with Okta?', 'Chris Wong · Website chat'),
                V.draft({ text: 'Yes. SSO with Okta is on the Business plan. Setup takes about 10 minutes: Settings, then Security, then SSO.', sources: [{ icon: 'book', name: 'Set up SSO' }], actions: false }),
              ],
            },
          }),
        ),
      }),
    }),
    split({
      flip: true,
      state: 'beta',
      title: 'Tell users if a bug is known <em>with Linear connected</em>',
      lead: 'When a customer reports a problem, Magpie checks Linear for a matching issue and tells them its status in plain words.',
      ticks: [
        '<b>Whether the bug is known</b>, or already fixed',
        "<b>Searches only</b> your own team's issues",
        '<b>No issue links</b>, ids or teammate names shared',
        '<b>New problems</b> go to your team with a note',
      ],
      visual: stage({
        tone: 'feathers',
        content: pair(
          V.trace({ title: 'Looked up for this reply', steps: [['Hid private data', 'Email checked', '4 ms'], ['Searched docs', 'Exporting your data', '118 ms'], ['Looked up Linear issues', 'Searched "CSV export fails"', '336 ms'], ['Fact check', 'All claims supported', '412 ms', 'ok']] }),
          threadWindow({
            thread: {
              name: 'Alex Kim',
              ch: 'chat',
              messages: [
                V.msgIn('CSV export has been broken since yesterday. What is going on?', 'Alex Kim · Website chat'),
                V.msgOut('Thanks for flagging it. This is a known bug with exports over 10,000 rows, and the fix is planned for this week. Exporting one month at a time works until then.', 'Magpie · Auto mode'),
              ],
            },
          }),
        ),
      }),
    }),
    scene({
      state: 'beta',
      title: 'Explain charges <em>with Stripe connected</em>',
      lead: "Magpie checks the signed-in customer's recent charges in your Stripe account and spots double payments. Refunds and disputes stay with your team.",
      screen: billingScene,
      cols: 4,
      items: [
        ['Each charge explained', 'With its date and amount.'],
        ['Double payments', 'Found and flagged for your team.'],
        ['Only their own account', "The customer's email is filled in by code."],
        ['Bank disputes', 'Go straight to Billing.'],
      ],
    }),
    split({
      title: 'Send each question <em>to the right team</em>',
      lead: 'Rules send billing, security and bug reports to the right team. When Magpie hands off, it leaves a note so nobody asks the customer twice.',
      ticks: [
        '<b>Rules assign</b> by keyword, inbox or custom field like plan',
        '<b>Teams like Billing</b>, with new chats handed out in turn',
        '<b>Handoff notes</b> that sum up the problem',
        '<b>Private notes and @mentions</b> inside the thread',
      ],
      link: ['See automations', '/features/automations/'],
      visual: stage({
        content: pair(
          handoffCard({ team: 'Billing', text: 'Customer asks for a custom invoice for their legal team. Not covered in the docs.', assignee: 'Sam Ortiz', color: '#0b7285' }),
          ruleCard({ title: 'Enterprise billing', ifs: ['Plan is Enterprise', 'Message contains "invoice"'], thens: ['Assign Billing team', 'Add label billing'] }),
        ),
      }),
    }),
  ],
  faqTitle: 'Questions from <em>software teams</em>',
  faqItems: [
    ['Can customers see our internal Linear comments?', 'No. Magpie tells customers whether a bug is known or fixed, in plain words. It never shares issue links, ids, teammate names or internal comments.'],
    ['How does Magpie know who the user is?', 'A signed identity check in the chat widget, the sender address on email, or a 6-digit email code. The email is filled in by code, never typed by the AI.'],
    ['Can enterprise accounts be handled differently?', 'Yes. Store the plan as a custom field and use a rule to send those chats to a team, or to keep Magpie in Draft mode for them.'],
    ['Does it work with Jira or GitHub?', 'Jira and GitHub are on the way. Linear works today, in early access.'],
  ],
  close: { title: 'Try Magpie <em>with your own docs</em>', lead: 'Add your docs site, ask Magpie the questions your users ask, and check its answers before customers see them.' },
});
