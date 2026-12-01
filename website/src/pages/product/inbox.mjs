import { LINKS } from '../../layout.mjs';
import { bento, cta, duo, faq, hero, links, logos, pair, section, split, stage, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Self-host for free', '/open-source/', 'line']];

const CHANNEL_CHIPS = [
  { icon: 'chat', name: 'Website chat' },
  { logo: 'gmail', name: 'Email' },
  { logo: 'whatsapp', name: 'WhatsApp' },
  { logo: 'instagram', name: 'Instagram' },
  { logo: 'messenger', name: 'Messenger' },
  { logo: 'telegram', name: 'Telegram' },
  { logo: 'line', name: 'LINE' },
  { logo: 'tiktok', name: 'TikTok' },
  { logo: 'x', name: 'X' },
  { icon: 'sms', name: 'SMS' },
  { icon: 'code', name: 'API' },
];

// The hero: list, conversation with a private note and Magpie's draft, and the contact beside it.
const heroApp = V.app({
  layout: 'three',
  minHeight: 520,
  cols: [
    V.inboxList(),
    V.thread({
      name: 'Maya Chen',
      ch: 'whatsapp',
      badges: [V.pill('Billing', 'blue'), V.STATUS.vip],
      messages: [
        V.msgIn('Hi, I think I was charged twice for my last order', 'Maya Chen · WhatsApp · 10:14'),
        V.note('Assigned to <b>Billing</b>. @Keren this one is yours, Magpie has a draft ready.', 'Private note · Sam Ruiz'),
        V.draft({
          text: "You're right, Maya. Order FG-10411 was charged twice for $34.00 on Nov 9. Would you like me to refund the duplicate?",
          sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'Duplicate charges' }],
        }),
      ],
      footer: V.composer(),
    }),
    `<div class="ui-col" style="background:#fbfbf9"><div class="ui-colhead"><b>Details</b><small>#2384</small></div><div style="padding:12px">${P.contactCard().replace('ui-card', 'ui-card full')}</div></div>`,
  ],
});

const instagramChat = V.phone({
  kind: 'instagram',
  messages: [
    ['them', 'Can I return a bag of beans I opened?'],
    ['me', 'Yes, within 30 days. Reply with your order number and we will send a return label.'],
    ['them', 'FG-10398, thank you!'],
  ],
});

export default {
  path: '/inbox/',
  title: 'Shared inbox',
  description: "Chat, email, WhatsApp, Instagram and more in one shared inbox, with teams, notes, rules, macros and reports. Magpie's drafts sit beside every conversation.",
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Product'], ['Shared inbox']],
      eyebrow: 'Shared inbox',
      title: 'Every customer conversation in <em>one inbox.</em>',
      lead: "Chat, email, WhatsApp and social messages land in one shared list. Your team sees who owns each one, and Magpie's draft is waiting beside it.",
      ctas: CTAS,
      note: ['11 channels', 'Open source core', 'Magpie built in'],
      visual: stage({ variant: 'blue', content: heroApp, pad: 48 }),
    }),
    logos({ text: 'Every channel your customers use, in one list', items: CHANNEL_CHIPS }),
    split({
      id: 'channels',
      eyebrow: '01 / Channels',
      title: 'Meet customers where they <em>already write</em>',
      lead: 'Each channel is an inbox. Every reply goes back out on the channel the customer used, so they never have to switch apps.',
      ticks: [
        '<b>Website chat</b> that matches your colors and greeting',
        '<b>Email</b> from Google, Microsoft or any mail server',
        '<b>WhatsApp, Messenger, Instagram, TikTok, Telegram, LINE, SMS and X</b>',
        '<b>An API channel</b> for anything else, with webhooks',
      ],
      link: ['See every channel', '/channels/'],
      visual: stage({ variant: 'warm', content: duo(instagramChat, P.inboxes()) }),
    }),
    split({
      flip: true,
      id: 'teamwork',
      eyebrow: '02 / Teamwork',
      title: 'Built for a team that <em>shares the load</em>',
      lead: 'Everyone works from the same list. Clear owners and statuses mean two people never answer the same customer.',
      ticks: [
        '<b>Open, pending, snoozed and resolved</b>, with priorities',
        '<b>Teams like Billing</b>, with new chats handed out in turn',
        '<b>Private notes and @mentions</b> inside the thread. Customers never see them.',
        '<b>Business hours</b> with an away message outside them',
      ],
      visual: stage({ content: pair(P.teamThread(), P.teamCard()) }),
    }),
    bento({
      id: 'automations',
      eyebrow: '03 / Automations',
      title: 'Let rules handle <em>the sorting</em>',
      lead: 'Set a rule once and it runs every time a conversation matches. Saved replies and macros cover the rest.',
      cards: [
        { span: 4, wide: true, title: 'Rules that run on their own', text: 'Start when a conversation is created, updated or gets a message. Assign, label, set priority, send a message or call a webhook.', visual: stage({ content: V.rule(), pad: 24 }) },
        { span: 2, title: 'Saved replies', text: "Type a slash to drop in a saved reply with the customer's name.", visual: stage({ variant: 'warm', content: P.savedReplies(), pad: 20 }) },
        { span: 3, title: 'Macros', text: 'Run several steps in one click: label, assign, reply and resolve.', visual: stage({ variant: 'warm', content: P.macro(), pad: 24 }) },
        { span: 3, title: 'Business hours', text: 'Set hours for each inbox, with an away message outside them.', visual: stage({ content: P.hours(), pad: 24 }) },
      ],
    }),
    split({
      id: 'reports',
      eyebrow: '04 / Reports',
      title: 'See how fast you reply, and <em>how it went</em>',
      lead: 'Live and historical reports for your whole team, plus what Magpie solved on its own.',
      ticks: [
        '<b>First reply time</b>, resolution time and volume',
        '<b>Reports by agent</b>, inbox, team and label',
        '<b>Satisfaction surveys</b> after a chat ends',
        "<b>Magpie's usage:</b> drafts sent, edited, discarded and solved",
      ],
      link: ['Reports and surveys', '/features/reports/'],
      visual: stage({ variant: 'ink', content: pair(V.reports(), P.agentReport()) }),
    }),
    stats({
      dark: true,
      items: [
        ['11', 'channels in one inbox'],
        ['MIT', 'licensed open source core'],
        ['Cloud', 'or on your own servers'],
        ['API', 'and webhooks for everything else'],
      ],
    }),
    bento({
      eyebrow: 'Contacts and more',
      title: "Know who you're talking to, and <em>who owns it</em>",
      lead: 'Every contact has a history: past conversations on any channel, custom fields like plan or region, and merged duplicates.',
      cards: [
        { span: 6, wide: true, title: 'Contacts and companies', text: 'A profile for everyone who writes in, with custom fields, merging and CSV import. Every past conversation sits on it, whatever the channel.', href: '/features/contacts/', linkText: 'See contacts', visual: stage({ content: P.contactCard(), pad: 28 }) },
        { span: 2, title: 'Known visitors', text: "Pass in the signed-in user's name and email with an identity check, so chats link to the right contact.", visual: stage({ variant: 'warm', content: P.knownVisitor(), pad: 20 }) },
        { span: 2, title: 'Satisfaction surveys', text: 'Ask customers to rate the chat when it ends, and see the scores in Reports.', visual: stage({ content: V.survey(), pad: 20 }) },
        { span: 2, title: 'Campaigns', text: 'Start the conversation first, on website chat or SMS.', href: '/features/campaigns/', linkText: 'See campaigns', visual: stage({ variant: 'warm', content: V.campaign().replace('width:300px', 'width:100%;max-width:300px'), pad: 20 }) },
      ],
    }),
    section({
      eyebrow: 'Coming next',
      title: 'What the inbox <em>learns next</em>',
      lead: 'These are on the way and turn on for your plan when they ship.',
      inner: `<div class="logo-row" style="justify-content:flex-start">${['Auto-sort by topic', 'Copilot in the reply box', 'Conversation summaries', 'Out-of-office replies'].map(name => `<span class="chip soon">${name}<em>Coming</em></span>`).join('')}</div>`,
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'The AI agent that answers from your help content.' },
        { href: '/help-center/', icon: 'book', title: 'Help center', text: 'Articles your customers can search, on your own domain.' },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'Connect Stripe and Linear in one click.' },
      ],
    }),
    faq({
      title: 'Questions about <em>the inbox</em>',
      items: [
        ['Can I bring my existing support email?', 'Yes. Sign in with Google or Microsoft, or connect any mail server with IMAP and SMTP. You can also forward your support address to a MagpieReply inbox.'],
        ['Do I need Magpie to use the inbox?', "No. The inbox works on its own. Turn Magpie on for the inboxes you choose, whenever you're ready."],
        ['Can I host it myself?', 'Yes. The inbox, channels, help center and reports are open source under the MIT license. See the <a href="/open-source/">self-hosting guide</a>.'],
        ['How many inboxes can I have?', 'As many as you need, each with its own team, hours and away message.'],
      ],
    }),
    cta({ eyebrow: 'Shared inbox', title: 'Bring every channel into <em>one inbox</em>', lead: 'Connect your channels in minutes, then let Magpie take the first reply when you are ready.', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Self-host for free', '/open-source/', 'ghost']] }),
  ],
};
