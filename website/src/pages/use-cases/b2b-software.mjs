import { features, pair, split, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, useCasePage } from './_shared.mjs';
import { chatWidget, handoffCard, knowledgeCard, pageCard, ruleCard, threadWindow } from './_visuals.mjs';

// Ledgerly is the software company in the homepage demo.
const LEDGERLY = { title: 'Ledgerly', color: '#0b8168' };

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
  stories: [
    {
      tab: 'Broken export',
      customer: ['Alex Kim', 'chat'],
      q: 'Our CSV export has been broken since yesterday.',
      look: ['linear', 'book'],
      seen: 'Your engineers already have an open issue about large exports.',
      screen: V.linearIssue(),
      facts: ['The export bug is known', 'A fix is planned for this week', 'Exporting by month works'],
      a: 'This is a known bug, and the fix is planned for this week. Exporting one month at a time works until then.',
    },
    {
      tab: 'Set up SSO',
      customer: ['Chris Wong', 'email'],
      q: 'Do you support SSO with Okta?',
      look: ['book', 'globe'],
      seen: 'The setup article covers Okta, and the pricing page says which plan has it.',
      screen: pageCard({ url: "help.ledgerly.com", label: "Help center", title: "Set up SSO", paras: ["<span class=\"ui-mark\">SSO works with Okta on the Business plan</span>. Go to Settings, then Security, then SSO."] }),
      facts: ['SSO works with Okta', 'It comes with the Business plan', 'Found under Settings, Security'],
      a: 'Yes. SSO with Okta is on the Business plan. You can set it up under Settings, then Security, then SSO.',
    },
    {
      tab: 'Custom invoice',
      customer: ['Lena Fischer', 'email'],
      q: 'We need a custom invoice for our legal team.',
      asked: "Your docs don't cover custom invoices, so Magpie doesn't guess.",
      a: "I'm passing this to our billing team. They'll reply to you here.",
      person: { name: 'Sam Ortiz', team: 'Billing', why: 'Sam sees what was asked and which account it is about.', note: 'Lena needs a custom invoice for the legal team. This is not covered in the docs.', reply: 'Hi Lena, happy to help. Which company name and tax number should be on the invoice?' },
    },
  ],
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
