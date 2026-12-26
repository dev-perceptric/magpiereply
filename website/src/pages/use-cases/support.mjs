import { features, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { scene, useCasePage } from './_shared.mjs';
import { inboxScene, threadWindow } from './_visuals.mjs';

const ROWS = [
  { name: 'Priya Nair', color: '#c2255c', ch: 'messenger', time: '1m', text: 'Third late order this month. I want a manager.', pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Maya Chen', color: '#e8590c', ch: 'whatsapp', time: '4m', text: 'Hi, I got charged twice for my order', pills: [V.STATUS.drafted] },
  { name: 'Kenji Ito', color: '#1971c2', ch: 'chat', time: '7m', text: 'Can I change my delivery day?', pills: [V.STATUS.solved] },
  { name: 'Ruth Adler', color: '#2b8a3e', ch: 'email', time: '15m', text: 'How do I return an unopened bag?', pills: [V.STATUS.solved] },
  { name: 'Omar Haddad', color: '#5f3dc4', ch: 'chat', time: '22m', text: 'Where do I find my invoice?', pills: [V.STATUS.solved] },
];

const inbox = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Priya Nair',
    ch: 'messenger',
    badges: [V.STATUS.urgent],
    messages: [
      V.msgIn('Third late order this month. I want a manager.', 'Priya Nair · Messenger · 10:02'),
      V.msgOut("I'm sorry, Priya. I'm bringing in a teammate who can look into this with you.", 'Magpie · 10:02'),
      V.sys('Handed to Support · Keren Ito'),
      V.msgOut("Hi Priya, it's Keren. I can see all three orders, and I'd like to put this right.", 'Keren Ito · 10:05'),
    ],
    footer: V.composer(),
  },
  side: { right: V.pill('Handed off', 'amber'), cards: [V.handoffNote(), V.sources([{ icon: 'book', name: 'Late deliveries', sub: 'Help center', tag: 'Article' }])] },
});

export default useCasePage({
  path: '/use-cases/support/',
  title: 'AI agent for customer support',
  description: 'An AI agent for support teams. Magpie answers common questions from your help content on chat, email and WhatsApp, checks each reply, and passes the rest to your team.',
  crumb: 'Support',
  heroCopy: {
    title: 'An AI agent for <em>customer support teams</em>',
    lead: "Magpie answers common support questions on chat, email, WhatsApp and social apps, using your own help content. It checks every reply before it goes out, and passes the chat to your team when a customer needs a person.",
  },
  tone: 'gray',
  brand: { title: 'Tidewell Coffee', color: '#8a5a2b' },
  chats: [
    { tab: 'Common question', icon: 'book', name: 'Kenji', ch: 'chat', q: 'Can I change my delivery day?', source: ['book', 'Change your delivery'], a: 'Yes. Go to Account, Deliveries and pick a new day. Changes made before noon count for the next delivery.', result: 'Checked against your help center' },
    { tab: 'Billing question', icon: 'dollar', name: 'Maya', ch: 'whatsapp', q: 'I got charged twice for my order.', source: ['stripe', "Maya's charges in Stripe"], a: 'I see two $34.00 charges on November 9, and one looks like a repeat. Our billing team will take it from here.', result: "Checked against the customer's charges" },
    { tab: 'Needs a person', icon: 'hand', name: 'Priya', ch: 'messenger', q: 'Third late order this month. I want a manager.', source: ['user', 'Customer asked for a person'], a: "I'm sorry, Priya. I'm bringing in a teammate who can look into this with you.", result: 'Sent to Support with a summary', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for support teams</em>',
  jobs: [
    { icon: 'book', title: 'Answers common questions', text: 'Replies to questions about orders, accounts, returns and billing from your help center, website and files.', asks: ['Where do I find my invoice?', 'How do I return this?'] },
    { icon: 'search', title: "Checks the customer's own records", text: 'With Stripe or Linear connected, it can look up a charge or a known bug for the person who is asking.', asks: ['Was I charged twice?', 'Is this bug being fixed?'] },
    { icon: 'users', title: 'Hands over to your team', text: 'When a customer needs a person, your teammate gets the chat with a summary, so the customer only explains it once.', asks: ['I want to talk to a manager.', "This still doesn't work."] },
  ],
  answers: [['Where do I find my invoice?', 'book', 'Help center'], ['How do I return an unopened bag?', 'file', 'Returns policy'], ['Can I change my delivery day?', 'book', 'Help center'], ['Was I charged twice?', 'stripe', 'Stripe', 'beta'], ['Is this bug being fixed?', 'linear', 'Linear', 'beta']],
  team: [['dollar', 'Refunds', 'Your team approves them, with the charge already found.'], ['heart', 'Upset customers', 'They reach a person who has already seen the chat.'], ['lock', 'Account changes', "Magpie can read some records, and it can't change them."], ['search', "Questions your content doesn't cover", 'You also see which article is missing.']],
  follow: { name: 'Kenji Ito', ch: 'chat', q: 'Can I change my delivery day?', sources: [{ icon: 'book', name: 'Change your delivery', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'Delivery days', sub: 'tidewellcoffee.com', tag: 'Page' }], claims: ['Pick a new day under Deliveries', 'Changes before noon count for the next one'], a: 'Yes. Go to Account, Deliveries and pick a new day. Changes made before noon count for the next delivery.', team: 'Support', summary: 'Kenji changed the delivery day, but the old day still shows in the account.' },
  body: [
    split({
      title: 'Answer common questions <em>from your help content</em>',
      lead: "Your help center, website and policy files hold most of the answers already. Magpie reads them, keeps up when they change and shows which page each answer came from.",
      ticks: [
        '<b>Orders and deliveries,</b> from your own policies',
        '<b>Accounts and passwords,</b> step by step',
        '<b>Returns, billing and plans,</b> in plain words',
        "<b>When there's no answer,</b> it says so and brings in your team",
      ],
      link: ['How knowledge works', '/features/knowledge/'],
      visual: stage({ tone: 'mint', content: pair(V.knowledge(), V.article()) }),
    }),
    split({
      flip: true,
      state: 'beta',
      title: "Look up a customer's charge <em>or a known bug</em>",
      lead: '"Was I charged twice?" isn\'t in any help article. Connect Stripe or Linear, and Magpie looks up the charge or the bug for the person asking.',
      ticks: [
        "<b>Only their own records,</b> once they've proved who they are",
        '<b>Read only,</b> so nothing gets changed by accident',
        '<b>Refunds stay with your team,</b> with the details ready',
      ],
      link: ['See integrations', '/integrations/'],
      visual: stage({
        content: pair(
          V.stripeCharges(),
          threadWindow({ thread: { name: 'Maya Chen', ch: 'whatsapp', badges: [V.pill('Verified', 'green', 'dot')], messages: [V.msgIn('Hi, I got charged twice for my order', 'Maya Chen · WhatsApp'), V.msgOut('Sorry about that, Maya. I see two $34.00 charges on November 9, and one looks like a repeat. Our billing team will take it from here.', 'Magpie')] } }),
        ),
      }),
    }),
    scene({
      title: 'Hand over to your team <em>with a summary</em>',
      lead: 'When someone is upset, asks for a person or needs a decision, Magpie passes the chat to your team. Your teammate gets the whole chat and a short note.',
      screen: inbox,
      items: [
        ['The customer is told', 'So nobody wonders what happens next.'],
        ['Your teammate gets a note', 'With what was asked and tried.'],
        ['Magpie stops replying', 'Until your team is done.'],
      ],
    }),
    split({
      title: 'Test Magpie first, <em>then let it reply alone</em>',
      lead: 'Begin in Draft mode, where Magpie writes and your team sends. When you\'re happy with what you see, let it answer on its own, one channel at a time.',
      ticks: [
        '<b>A replay test</b> on your past chats comes first',
        '<b>90% has to pass</b> before Auto can be turned on',
        '<b>One switch</b> turns it off again',
      ],
      link: ['How Draft and Auto work', '/features/draft-and-auto/'],
      visual: stage({ tone: 'mint', content: pair(V.replay(), V.modes({ active: 'auto' })) }),
    }),
  ],
  faqTitle: 'Questions from <em>support teams</em>',
  faqItems: [
    ['Will Magpie replace our team?', "It isn't built for that. It takes the repeat questions, and it hands over as soon as someone needs a person."],
    ['What if our help center is thin?', 'You can start with your website and a few files. Magpie also lists the questions it couldn\'t answer, which gives you a good list of what to write next.'],
    ['Can customers always reach a person?', "Yes. If someone asks for a person, Magpie hands over. After two automatic replies, it also passes on a customer who still needs help."],
    ['We already have a help desk. Do we have to move?', 'To use Magpie, yes, because it works inside the MagpieReply inbox. Try one channel first and move the rest when you\'re comfortable.'],
  ],
  close: { title: 'Try Magpie <em>with your support questions</em>', lead: 'Add your help center, ask Magpie the questions your team answers most, and check its replies before customers see them.' },
});
