import { features, pair, photoBand, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { scene, useCasePage } from './_shared.mjs';
import { chatWidget, inboxScene, threadWindow } from './_visuals.mjs';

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
  description: 'Magpie answers everyday support questions from your help content on chat, email and WhatsApp, checks each reply, and hands the hard ones to your team.',
  crumb: 'Support',
  heroCopy: {
    title: 'Clear the easy questions. <em>Keep your team for the hard ones.</em>',
    lead: 'A lot of support is the same twenty questions, asked in new ways. Magpie answers those from your own help content, so your team has time for the customers who really need a person.',
    note: ['Chat, email and WhatsApp', 'Every reply checked', 'A person when it matters'],
    visual: stage({
      tone: 'gray',
      content: pair(
        chatWidget({ title: 'Tidewell Coffee', color: '#8a5a2b', messages: [['c', 'Can I change my delivery day?'], ['m', 'Yes. Go to Account, Deliveries and pick a new day. Changes made before noon count for the next delivery.', 'Magpie · 2:14 a.m.']] }),
        V.factCheck({ claims: [['Pick a new day under Deliveries', true], ['Before noon counts for the next one', true]] }),
      ),
    }),
  },
  body: [
    split({
      title: 'Answers from <em>what you\'ve already written</em>',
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
      title: 'Facts about <em>this customer</em>',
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
      title: 'A person steps in, <em>and already knows the story</em>',
      lead: 'When someone is upset, asks for a person or needs a decision, Magpie steps back. Your teammate gets the whole chat and a short note.',
      screen: inbox,
      items: [
        ['The customer is told', 'So nobody wonders what happens next.'],
        ['Your teammate gets a note', 'With what was asked and tried.'],
        ['Magpie stays out of the way', 'Until your team is done.'],
      ],
    }),
    photoBand({
      photo: 'support-team',
      alt: 'A support team talking together at their desks',
      title: 'Better days for <em>the people who answer</em>',
      lead: "Nobody enjoys typing the same reply forty times. With the repeat questions handled, your team can spend their time on the ones where care makes a difference.",
      screen: V.survey(),
    }),
    split({
      title: 'Start small, and <em>check its work</em>',
      lead: 'Begin in Draft mode, where Magpie writes and your team sends. When you\'re happy with what you see, let it answer on its own, one channel at a time.',
      ticks: [
        '<b>A replay test</b> on your past chats comes first',
        '<b>90% has to pass</b> before Auto can be turned on',
        '<b>One switch</b> turns it off again',
      ],
      link: ['How Draft and Auto work', '/features/draft-and-auto/'],
      visual: stage({ tone: 'mint', content: pair(V.replay(), V.modes({ active: 'auto' })) }),
    }),
    features({
      title: 'The rest of <em>a support desk</em>',
      items: [
        { icon: 'route', title: 'Automations', text: 'Sort, label and assign new conversations as they arrive.' },
        { icon: 'book', title: 'Help center', text: 'Let people find answers themselves, on your own domain.' },
        { icon: 'chart', title: 'Reports', text: 'See reply times, busy hours and what Magpie solved.' },
      ],
    }),
  ],
  relatedKeys: ['sales', 'success', 'inbox'],
  faqTitle: 'Questions from <em>support teams</em>',
  faqItems: [
    ['Will Magpie replace our team?', "It isn't built for that. It takes the repeat questions, and it hands over as soon as someone needs a person."],
    ['What if our help center is thin?', 'You can start with your website and a few files. Magpie also lists the questions it couldn\'t answer, which gives you a good list of what to write next.'],
    ['Can customers always reach a person?', "Yes. If someone asks for a person, Magpie hands over. After two automatic replies, it also passes on a customer who still needs help."],
    ['We already have a help desk. Do we have to move?', 'To use Magpie, yes, because it works inside the MagpieReply inbox. Try one channel first and move the rest when you\'re comfortable.'],
  ],
  close: { title: 'Give your team <em>their time back</em>' },
});
