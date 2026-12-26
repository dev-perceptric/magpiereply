import { LINKS } from '../../layout.mjs';
import { bento, cta, hero, stage, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { convoCard, inboxScene, maskedCard } from './_visuals.mjs';

// One inbox with a question from every industry on this page.
const ROWS = [
  { name: 'Hana Mori', color: '#e8590c', ch: 'whatsapp', time: '2:04', text: 'Our flight lands at 1:40. Can we still check in tonight?', pills: [V.STATUS.solved] },
  { name: 'Jamie Park', color: '#1971c2', ch: 'chat', time: '1:48', text: 'When does spring enrollment close?', pills: [V.STATUS.solved] },
  { name: 'Leo Garcia', color: '#495057', ch: 'chat', time: '1:30', text: 'My card •••• 4242 was declined at checkout', pills: [V.STATUS.solved] },
  { name: 'Hugo Lambert', color: '#e67700', ch: 'chat', time: '1:12', text: 'My Nov 10 payout looks $40 short', pills: [V.STATUS.handed] },
  { name: 'Maya Ross', color: '#7048e8', ch: 'instagram', time: '0:55', text: 'Can I move my 6 pm spin class to Thursday?', pills: [V.STATUS.solved] },
  { name: 'Jordan Lee', color: '#c2255c', ch: 'instagram', time: '0:31', text: 'Can I return a jacket I wore once?', pills: [V.STATUS.drafted] },
  { name: 'Alex Kim', color: '#5f3dc4', ch: 'chat', time: '0:12', text: 'CSV export has been broken since yesterday', pills: [V.STATUS.solved] },
];

const everyInbox = inboxScene({
  rows: ROWS,
  listTitle: 'All open',
  thread: {
    name: 'Hana Mori',
    ch: 'whatsapp',
    badges: [V.STATUS.solved],
    messages: [
      V.msgIn('Hi! Our flight lands at 1:40. Can we still check in tonight?', 'Hana Mori · WhatsApp · 2:03'),
      V.msgOut('Welcome, Hana! Our front desk is open 24 hours, so you can check in whenever you arrive.', 'Magpie · Auto mode · 2:03'),
      V.msgIn('Perfect, see you soon 🙏', 'Hana Mori · 2:05'),
      V.sys('Solved by Magpie'),
    ],
    footer: V.composer(),
  },
  side: {
    right: V.pill('Auto mode', 'blue'),
    cards: [
      V.factCheck({ claims: [['Front desk is open 24 hours', true], ['Check in whenever you arrive', true]] }),
      V.sources([{ icon: 'book', name: 'Check-in and arrival', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'alderbayhotel.com/faq', sub: 'Website', tag: 'Page' }]),
    ],
  },
  minHeight: 520,
});

const CARDS = [
  {
    span: 3,
    title: 'Online stores',
    text: 'Shipping, returns and payment questions, from your own policies.',
    tone: 'mint',
    href: '/online-stores/',
    linkText: 'Magpie for online stores',
    visual: convoCard({ name: 'Jordan Lee', ch: 'instagram', messages: [['c', 'Can I return a jacket I wore once? Tags are still on.'], ['m', 'Yes! Within 30 days with the tags on, and returns are free.', 'Magpie · Returns policy']] }),
  },
  {
    span: 3,
    title: 'B2B software',
    text: 'Docs answers, known bugs from Linear and billing from Stripe.',
    tone: 'gray',
    href: '/b2b-software/',
    linkText: 'Magpie for B2B software',
    visual: convoCard({ name: 'Alex Kim', ch: 'chat', messages: [['c', 'Our CSV export has been broken since yesterday?'], ['m', "That's a known bug, and the fix ships this week. Exporting by month works until then.", 'Magpie · Linear, in progress']] }),
  },
  {
    span: 2,
    title: 'Fintech',
    text: 'Account and payment questions, answered safely.',
    tone: 'feathers',
    href: '/industries/fintech/',
    linkText: 'Magpie for fintech',
    visual: convoCard({ name: 'Leo Garcia', ch: 'chat', messages: [['c', `My card ${maskedCard('4242')} was declined. Can you charge it again?`], ['m', "Please don't share card numbers in chat. The app shows why it was declined under Card, then Activity.", 'Magpie · Card number hidden']] }),
  },
  {
    span: 2,
    title: 'Travel and hospitality',
    text: 'Answers for travelers, in every time zone.',
    tone: 'blue',
    href: '/industries/travel/',
    linkText: 'Magpie for travel',
    visual: convoCard({ name: 'Hana Mori', ch: 'whatsapp', messages: [['c', 'Our flight lands at 1:40. Can we still check in?', 'Hana · 2:03'], ['m', 'Yes! The front desk is open 24 hours.', 'Magpie · 2:03']] }),
  },
  {
    span: 2,
    title: 'Education',
    text: 'Enrollment, billing and how-to, the night before a deadline.',
    tone: 'lilac',
    href: '/industries/education/',
    linkText: 'Magpie for education',
    visual: convoCard({ name: 'Jamie Park', ch: 'chat', messages: [['c', 'When does spring enrollment close?', 'Jamie · 11:48 pm'], ['m', 'March 15 at midnight. You can finish your application in your student portal.', 'Magpie · Key dates']] }),
  },
  {
    span: 3,
    title: 'Marketplaces',
    text: 'Buyers and sellers, each answered from the right content.',
    tone: 'mint',
    href: '/industries/marketplaces/',
    linkText: 'Magpie for marketplaces',
    visual: convoCard({ name: 'Hugo Lambert', ch: 'chat', right: V.pill('Seller', 'dark'), messages: [['c', "When do I get paid for last week's orders?"], ['m', 'Payouts go out every Monday for orders delivered by Friday.', 'Magpie · Seller help center']] }),
  },
  {
    span: 3,
    title: 'Health and wellness',
    text: 'Calm, quick answers for gyms, studios and wellness brands.',
    tone: 'sky',
    href: '/industries/wellness/',
    linkText: 'Magpie for wellness',
    visual: convoCard({ name: 'Nina Alvarez', ch: 'instagram', messages: [['c', 'Can I freeze my membership for a month?'], ['m', 'Yes, up to two months a year. Freeze it in the app under Membership.', 'Magpie · Membership freezes']] }),
  },
  {
    span: 3,
    title: 'Home services',
    text: 'Quick answers while you work, and job details ready for you.',
    tone: 'gray',
    href: '/industries/home-services/',
    linkText: 'Magpie for home services',
    visual: convoCard({ name: 'Lena Fischer', ch: 'whatsapp', messages: [['c', 'Do you cover Milton? I need a boiler service.'], ['m', 'Yes, we cover Milton. A boiler service is $120 and takes about an hour.', 'Magpie · Prices page']] }),
  },
  {
    span: 3,
    title: 'Internet and phone',
    text: 'Plans, router fixes and bills, one step at a time.',
    tone: 'blue',
    href: '/industries/telecom/',
    linkText: 'Magpie for providers',
    visual: convoCard({ name: 'Ines Duarte', ch: 'chat', messages: [['c', 'Which plan is good for three people working at home?'], ['m', "Plus should suit you. It's 300 Mbps for $45 a month.", 'Magpie · Plans page']] }),
  },
];

export default {
  path: '/industries/',
  title: 'Industries',
  description: 'MagpieReply for online stores, B2B software, fintech, travel and hospitality, education, marketplaces, health and wellness, home services, and internet and phone providers.',
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Industries']],
      title: 'MagpieReply for <em>your industry.</em>',
      lead: "Every business gets its own kind of questions, before people buy and after. See how Magpie would answer yours.",
      visual: stage({ tone: 'feathers', content: everyInbox, pad: 48 }),
    }),
    bento({
      title: 'What Magpie says to <em>your customers</em>',
      lead: 'A typical question from each kind of team, answered from that team\'s own help content.',
      cards: CARDS.map(card => ({ ...card, visual: stage({ content: card.visual }) })),
    }),
    stats({
      title: 'The same limits, <em>whatever you sell</em>',
      items: [
        ['5 websites', 'of up to 50 pages each, plus your help center'],
        ['50 files', 'PDF, Word, Markdown and more, up to 20 MB each'],
        ['90%', 'replay score over 10 or more replies before Auto unlocks'],
        ['$50', 'refunds from this amount always wait for a teammate'],
      ],
      note: 'Magpie proposes refunds and never makes them. After two automatic replies, a customer who still needs help goes to a person.',
    }),
    cta({ title: 'Find out what Magpie would say <em>to your customers</em>', ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']] }),
  ],
};
