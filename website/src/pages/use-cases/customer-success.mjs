import { features, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { scene, useCasePage } from './_shared.mjs';
import { chatWidget, contactCard, handoffCard, inboxScene, knowledgeCard, ruleCard } from './_visuals.mjs';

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
  description: 'Magpie walks new customers through setup with the steps from your own help articles, and sends renewals and cancellations to the person who looks after the account.',
  crumb: 'Customer success',
  heroCopy: {
    title: 'Get new customers <em>past the first hard part.</em>',
    lead: "People often give up on a new product at one small step nobody helped them with. Magpie answers right there, with the steps from your own articles, so your team can focus on the accounts that need a person.",
    note: ['Steps from your own docs', 'Inside your product', 'Renewals go to people'],
    visual: stage({
      tone: 'lilac',
      content: pair(
        chatWidget({ ...LEDGERLY, messages: [['c', 'How do I add a teammate?'], ['m', "Open Settings, choose Team, then press Invite. They'll get an email with a link to join.", 'Magpie · Fact check passed']] }),
        V.sources([{ icon: 'book', name: 'Invite people to your team', sub: 'Help center', tag: 'Article' }]),
      ),
    }),
  },
  body: [
    split({
      title: 'Setup help <em>at the moment they\'re stuck</em>',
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
      title: 'Important accounts <em>go to the right person</em>',
      lead: "A renewal or a cancellation deserves a real conversation. Tell Magpie which accounts and topics to leave alone, and it hands them over straight away.",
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
      title: 'See the person <em>behind the question</em>',
      lead: "Plan, company and past conversations sit beside every chat. So when your team joins, they know if it's someone's first week or their third year.",
      screen: inbox,
      items: [
        ['Your own fields', 'Like plan, seats and start date.'],
        ['One history', 'Across chat, email and messages.'],
        ['Notes for the team', 'That the customer never sees.'],
      ],
    }),
    split({
      state: 'beta',
      title: 'Straight answers about <em>known problems</em>',
      lead: "Connect Linear, and Magpie can tell a customer if a bug is already known or fixed. That's a much nicer answer than \"we'll look into it\".",
      ticks: [
        '<b>Plain words,</b> with no ticket numbers or internal notes',
        '<b>New reports</b> go to your team with the details',
        '<b>A workaround,</b> when your docs have one',
      ],
      link: ['See integrations', '/integrations/'],
      visual: stage({ tone: 'mint', content: V.linearIssue() }),
    }),
    features({
      title: 'Spot trouble <em>a little earlier</em>',
      items: [
        { icon: 'search', title: 'Questions without an answer', text: 'See what Magpie couldn\'t find, so you know which guide to write next.' },
        { icon: 'star', title: 'Satisfaction scores', text: 'Ask how a chat went, and read the low scores first.' },
        { icon: 'megaphone', title: 'A nudge on the page', text: 'Offer help on the page where people tend to stop.' },
      ],
    }),
  ],
  relatedKeys: ['support', 'sales', 'b2b'],
  faqTitle: 'Questions from <em>success teams</em>',
  faqItems: [
    ['Can Magpie see what a customer did in our product?', "No. It knows what you pass in, like their plan or start date, and what they've written before."],
    ['Can it change a plan or cancel an account?', 'No. It explains how, or hands the chat to the person who looks after that account.'],
    ['Can some customers always get a person?', 'Yes. Add a rule for those accounts, and Magpie stays out of their chats.'],
    ['Does it work inside our app?', 'Yes. Add the chat to your web app the same way you\'d add it to your website. Customers who are signed in are recognized with a secure check.'],
  ],
  close: { title: 'Help every new customer <em>find their feet</em>', lead: 'Add your docs and ask Magpie the question every new customer asks.' },
});
