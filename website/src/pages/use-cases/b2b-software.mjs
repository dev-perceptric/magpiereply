import { features, pair, split, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, comingNext, scene, useCasePage } from './_shared.mjs';
import { chatWidget, contactCard, handoffCard, inboxScene, knowledgeCard, ruleCard, threadWindow } from './_visuals.mjs';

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
  title: 'For B2B software',
  description: 'Magpie answers how-to questions from your docs, checks Linear for known bugs and Stripe for charges, and sends the hard ones to the right team.',
  crumb: 'B2B software',
  heroCopy: {
    title: 'Support that knows your <em>bugs and your billing.</em>',
    lead: "Magpie answers how-to questions from your docs, checks Linear for known bugs and Stripe for the account's charges, and sends the hard ones to the right team.",
    note: ['Docs answers with sources', 'Bug status from Linear', 'Charges from Stripe'],
    visual: stage({
      tone: 'gray',
      content: pair(
        chatWidget({ ...LEDGERLY, sub: 'Website chat · Magpie answers right away', messages: [['c', 'Our CSV export has been broken since yesterday?'], ['m', "That's a known bug, and the fix ships this week. Exporting by month works until then.", 'Magpie']] }),
        V.linearIssue(),
      ),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'Answer the questions <em>that come before a demo</em>',
      lead: 'Buyers read your pricing page, wonder about one thing and leave. Magpie answers it from your site, and brings in sales when they want to talk.',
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
      title: 'How-to answers <em>from your docs</em>',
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
      title: 'Tell customers <em>when a bug is fixed</em>',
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
      title: 'Charge questions, answered <em>from the account itself</em>',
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
      title: 'The hard ones reach <em>the right person</em>',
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
    steps({
      title: 'Answers for users, <em>context for your team</em>',
      items: [
        { title: 'A user asks', text: 'Signed-in users are known, so Magpie can look up their account.', visual: contactCard({ name: 'Dana Ruiz', color: '#2b8a3e', ch: 'email', sub: 'dana@acme.example', tag: V.pill('Identity verified', 'green'), kv: [['Company', 'Acme'], ['Plan', 'Enterprise'], ['Seats', '12']] }) },
        { title: 'Magpie answers from the docs', text: 'With the article it used and a fact check.', visual: V.sources([{ icon: 'book', name: 'How seats are billed', sub: 'Docs', tag: 'Article' }, { app: 'stripe', name: 'Charges for Acme', sub: 'Stripe lookup', tag: 'App' }]) },
        { title: 'Your team stays in the loop', text: 'Private notes and mentions inside the thread.', visual: V.card({ title: 'Private note', iconName: 'lock', right: V.pill('Team only'), body: `<div class="ui-card-b">${V.note('<b>@Sam</b> can you confirm the seat change on Nov 3 before we reply?', 'Keren Ito · Private note')}</div>` }) },
      ],
    }),
    features({
      title: 'Built for <em>software teams</em>',
      items: [
        { title: 'Known users', text: "Pass in the signed-in user's name and email with an identity check, so every chat links to the right account." },
        { title: 'API and webhooks', text: "Send conversations and events to your own tools, or add a channel we don't support yet." },
        { title: 'Docs in every language', text: 'A version of your help center for each language, each on its own address.' },
        { title: 'Your support email', text: 'Sign in with Google or Microsoft, or connect any mail server.' },
        { title: 'Reports by label', text: 'See which topics and features bring in the most questions.' },
        { title: 'Slack threads', text: 'Each new conversation opens a thread in the Slack channel you pick. Reply there, and the user gets your answer.' },
      ],
    }),
    comingNext(['Jira and GitHub lookups', 'Copilot in the reply box', 'Conversation summaries']),
  ],
  relatedKeys: ['magpie', 'integrations', 'security'],
  faqTitle: 'Questions from <em>software teams</em>',
  faqItems: [
    ['Can customers see our internal Linear comments?', 'No. Magpie tells customers whether a bug is known or fixed, in plain words. It never shares issue links, ids, teammate names or internal comments.'],
    ['How does Magpie know who the user is?', 'A signed identity check in the chat widget, the sender address on email, or a 6-digit email code. The email is filled in by code, never typed by the AI.'],
    ['Can enterprise accounts be handled differently?', 'Yes. Store the plan as a custom field and use a rule to send those chats to a team, or to keep Magpie in Draft mode for them.'],
    ['Does it work with Jira or GitHub?', 'Jira and GitHub are on the way. Linear works today, in early access.'],
  ],
  close: { title: 'Let Magpie handle <em>the first reply</em>' },
});
