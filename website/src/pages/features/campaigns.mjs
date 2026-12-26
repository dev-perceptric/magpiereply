import { LINKS } from '../../layout.mjs';
import { cta, duo, faq, hero, links, pair, photoBand, ruled, section, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']];

const smsPhone = V.phone({
  kind: 'sms',
  name: 'Tidewell Coffee',
  messages: [
    ['them', 'Our winter sale starts Friday. VIPs get early access: reply YES for the link.'],
    ['me', 'YES'],
    ['them', 'Here you go, Ravi: tidewellcoffee.com/winter. Early access ends Sunday.'],
  ],
});

const repliesTicks = [
  ['Same inbox', 'Campaign replies sit with everything else.'],
  ['Rules and assignment', 'They still apply to every reply.'],
  ['Magpie can answer', 'In Draft or Auto, like any chat.'],
  ['Reports count them', 'You see the extra volume.'],
];

export default {
  path: '/features/campaigns/',
  title: 'Campaigns',
  description: 'Start conversations first: messages on your website chat for visitors on a page, and one-time SMS campaigns to a group of contacts.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Platform'], ['Campaigns']],
      state: 'live',
      title: 'Send messages to customers <em>before they write to you</em>',
      lead: 'Greet visitors on the pages where they need help, and send one-time SMS messages to a group of contacts.',
      ctas: CTAS,
      note: ['Website chat', 'SMS', 'On every plan'],
      visual: stage({ tone: 'mint', content: duo(smsPhone, F.campaignWidget({ reply: false, width: 220 })) }),
    }),
    split({
      id: 'website',
      title: 'Show a chat message <em>on the pages you choose</em>',
      lead: 'Show a message in your chat widget to visitors on a page you choose, like pricing or checkout.',
      ticks: [
        '<b>Pick the page</b> by its address',
        '<b>Write the message</b> and pick the sender',
        '<b>Only during business hours</b>, if you like',
        '<b>Turn a campaign on or off</b> any time',
      ],
      visual: stage({ content: pair(F.webCampaign(), F.campaignWidget()) }),
    }),
    split({
      flip: true,
      id: 'timing',
      title: 'Choose when <em>the message appears</em>',
      lead: 'Wait a few seconds before the message shows, so it helps instead of interrupting.',
      ticks: [
        '<b>A wait time</b> you choose',
        '<b>Business hours only</b>, or any time',
        '<b>Each campaign</b> on its own inbox',
        '<b>Visitors reply</b> straight into the chat',
      ],
      visual: stage({ tone: 'mint', content: pair(F.campaignPage(), F.campaignTiming()) }),
    }),
    photoBand({
      photo: 'phone',
      alt: 'A person reading a message on a phone',
      title: 'Send one message <em>to a group of contacts</em>',
      lead: 'Pick contacts by label, write the message and schedule it for later. It goes out from your SMS inbox, and each reply comes back as a conversation.',
      screen: F.smsCampaign(),
    }),
    section({
      id: 'replies',
      title: 'Replies arrive <em>in your inbox</em>',
      lead: 'Campaign replies arrive like any other conversation, so your team or Magpie can answer them.',
      inner: `<div class="rv">${stage({ tone: 'feathers', content: `<div style="width:100%;max-width:980px">${F.campaignReplies()}</div>`, pad: 40 })}</div>${ruled(repliesTicks.map(([title, text]) => `<h3>${title}</h3><p class="sub">${text}</p>`), 4, 'captions')}`,
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/reports/', icon: 'chart', title: 'Reports', text: 'Reply times, volume and satisfaction.' },
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules, macros and saved replies.' },
        { href: '/features/contacts/', icon: 'users', title: 'Contacts', text: 'Every customer and company, with history.' },
      ],
    }),
    faq({
      title: 'Questions about <em>campaigns</em>',
      items: [
        ['Which channels support campaigns?', 'Website chat, for visitors on a page, and SMS, for one-time messages to a group of contacts.'],
        ['Do campaign replies count as AI conversations?', 'Only if Magpie replies. Conversations your team handles alone are free and unlimited.'],
        ['Can we stop a campaign?', 'Yes. Turn website campaigns off any time, and remove a scheduled SMS campaign before it sends.'],
      ],
    }),
    cta({
      title: 'Set up your <em>first campaign</em>',
      lead: 'Start the conversation on website chat or SMS. Campaigns come with the inbox on every plan.',
      ctas: [['Get started', LINKS.SIGNUP], ['Book a demo', LINKS.CONTACT, 'link']],
    }),
  ],
};
