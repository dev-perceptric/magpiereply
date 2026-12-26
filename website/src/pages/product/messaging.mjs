import { LINKS } from '../../layout.mjs';
import { bento, cta, duo, faq, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { inboxCard, narrow } from '../use-cases/_visuals.mjs';
import * as P from './_visuals.mjs';

const whatsapp = V.phone({ kind: 'whatsapp', messages: [
  ['me', 'Hi! Is the Ridgeline blend good for espresso?', '9:41'],
  ['them', 'It is. It\'s our most popular one for espresso, $17 a bag.', '9:41'],
  ['me', 'Great, and how fast is delivery?', '9:42'],
  ['them', 'Standard orders arrive in 4 to 7 business days.', '9:42'],
] });
const instagram = V.phone({ kind: 'instagram', messages: [
  ['me', 'Do you have a decaf?'],
  ['them', 'Yes, Night Shift. It\'s $18 a bag and we roast it every week.'],
  ['me', 'Perfect, thank you!'],
] });

const mixed = [
  { name: 'Hana Mori', color: '#e8590c', ch: 'whatsapp', time: '1m', text: 'Is the Ridgeline blend good for espresso?', pills: [V.STATUS.solved] },
  { name: 'Jordan Lee', color: '#7048e8', ch: 'instagram', time: '3m', text: 'Do you have a decaf?', pills: [V.STATUS.solved] },
  { name: 'Ana Souza', color: '#2b8a3e', ch: 'messenger', time: '9m', text: 'My bag arrived open', pills: [V.STATUS.handed] },
  { name: 'Kenji Ito', color: '#1971c2', ch: 'line', time: '15m', text: 'Can I skip next month?', pills: [V.STATUS.drafted] },
];

export default {
  path: '/channels/messaging/',
  title: 'WhatsApp and social messages',
  description: 'Bring WhatsApp, Instagram, Messenger, Telegram, LINE, SMS, TikTok and X into one inbox, where Magpie answers from your content and your team takes over when needed.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Channels', '/channels/'], ['WhatsApp and social']],
      title: 'Answer WhatsApp and social messages <em>with an AI agent</em>',
      lead: 'A quick question on WhatsApp or Instagram is often someone about to buy. Magpie replies right there from your own content, and your team sees it all in one inbox.',
      ctas: [['Get started', LINKS.SIGNUP], ['See all channels', '/channels/', 'link']],
      note: ['WhatsApp and Instagram', 'One inbox', 'Replies in the same app'],
      visual: stage({ tone: 'feathers', content: duo(whatsapp, narrow(V.sources([{ icon: 'globe', name: 'Ridgeline blend', sub: 'Product page' }, { icon: 'book', name: 'Delivery times', sub: 'Help center' }]))) }),
    }),
    bento({
      id: 'apps',
      title: 'Messaging apps <em>you can connect</em>',
      lead: "You don't need to be on all of them. Start with the one where people message you most.",
      cards: [
        { span: 3, tone: 'mint', title: 'WhatsApp', text: 'Connect your business number and answer from the shared inbox.', visual: stage({ pad: 24, content: V.phone({ kind: 'whatsapp', messages: [['me', 'Can I skip next month\'s delivery?', '8:05'], ['them', 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', '8:05']] }) }) },
        { span: 3, title: 'Instagram and Messenger', text: 'Direct messages from both, each with its own team and settings.', visual: stage({ pad: 24, content: instagram }) },
        { span: 6, wide: true, title: 'Telegram, LINE, SMS, TikTok and X', text: 'All in the same list as your chat and email, so nobody has to check five apps in the morning.', visual: stage({ pad: 28, content: P.allChannels({ cols: 3, gutter: 150, only: ['Telegram', 'LINE', 'SMS', 'TikTok', 'X', 'Messenger'] }) }) },
      ],
    }),
    split({
      id: 'one-list',
      title: 'See messages from every app <em>in one list</em>',
      lead: 'Your team works from one place, whichever app the customer picked. The reply goes back where the message came from.',
      ticks: [
        '<b>One history</b> for each customer, with their past messages',
        '<b>Photos, files</b> and saved replies',
        '<b>Off, Draft or Auto</b> for each app on its own',
        '<b>Assign</b> a chat, so nobody replies twice',
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({ tone: 'mint', content: pair(inboxCard({ title: 'All open', rows: mixed }), V.handoffNote()) }),
    }),
    links({
      title: 'More <em>channels</em>',
      items: [
        { href: '/channels/website-chat/', icon: 'chat', title: 'Website chat', text: 'A chat box in your own colors.' },
        { href: '/channels/email/', icon: 'mail', title: 'Email', text: 'Your support address, shared with the team.' },
        { href: '/channels/', icon: 'globe', title: 'All channels', text: 'The full list, plus the API for your own.' },
      ],
    }),
    faq({
      title: 'Questions about <em>messaging apps</em>',
      items: [
        ['What do we need to connect WhatsApp?', 'A phone number on the WhatsApp Business Platform. You sign in with Meta, or connect a number you have through Twilio.'],
        ['Is there a time limit on replies?', 'Yes, and the apps set it. WhatsApp, for example, allows a normal reply for 24 hours after the customer\'s last message. After that you can send one of your approved templates. The inbox shows when that time is up.'],
        ['Do the apps charge for messages?', 'Some do. WhatsApp and SMS providers have their own prices, which you pay to them. We don\'t add a fee for each message.'],
        ['Does Magpie answer public comments?', 'No. It answers direct messages only, so you\'d still answer comments in the app itself.'],
      ],
    }),
    cta({ title: 'Connect your <em>first messaging app</em>', lead: 'Connect the app your customers message you on most.' }),
  ],
};
