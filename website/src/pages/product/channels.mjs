import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, photoBand, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Self-host for free', '/open-source/', 'line']];

const whatsappChat = V.phone({
  kind: 'whatsapp',
  messages: [
    ['them', "Can I skip next month's delivery?", '9:41'],
    ['me', 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', '9:41'],
    ['them', 'Done, thanks!', '9:43'],
  ],
});

const instagramChat = V.phone({
  kind: 'instagram',
  messages: [
    ['them', 'Do you have a decaf version of the Ridgeline blend?'],
    ['me', 'Not the Ridgeline, but we roast a decaf every week. Want the link?'],
    ['them', 'Yes please!'],
  ],
});

const apiCall = P.term(
  [
    '<span class="c"># a message from your own app</span>',
    '<span class="p">$</span> API=$MAGPIE/api/v1/accounts/1',
    '<span class="p">$</span> curl -X POST $API/conversations \\',
    '  -H "api_access_token: $TOKEN" \\',
    '  -d @message.json',
    '<span class="g">✓</span> 200 conversation 2384 created',
    '<span class="c"># replies arrive at your webhook</span>',
  ].join('\n'),
  'in-app chat — zsh',
);

export default {
  path: '/channels/',
  title: 'Channels',
  description: 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, SMS, TikTok, X and an API channel, all in one shared inbox.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Channels']],
      eyebrow: 'Channels',
      title: 'Every channel, <em>one inbox.</em>',
      lead: 'Customers write wherever they like. Every message lands in one shared inbox, and every reply goes back on the channel they used.',
      ctas: CTAS,
      note: ['11 channels', 'Magpie on any of them', 'Open source core'],
      visual: stage({ variant: 'blue', content: P.channelPicker(), pad: 28 }),
    }),
    split({
      id: 'website-chat',
      eyebrow: '01 / Website chat',
      title: 'A chat widget that looks like <em>your brand</em>',
      lead: 'Add a short script to your site. Pick the colors, greeting and team photos, and show popular help articles before a visitor types.',
      ticks: [
        '<b>Your colors</b>, greeting and position',
        '<b>Popular articles</b> before a customer types',
        '<b>Business hours</b> and an away message',
        '<b>Identity checks</b> for signed-in users',
      ],
      visual: stage({ variant: 'warm', content: pair(P.widgetSettings(), V.widget()) }),
    }),
    split({
      flip: true,
      id: 'email',
      eyebrow: '02 / Email',
      title: 'Your support address, <em>in the inbox</em>',
      lead: 'Sign in with Google or Microsoft, connect any mail server, or forward your support address.',
      ticks: [
        '<b>Google and Microsoft</b> sign-in',
        '<b>Any mail server</b> with IMAP and SMTP',
        '<b>Forward</b> your existing support address',
        '<b>Replies come from your own address</b>',
      ],
      visual: stage({ content: pair(P.emailSettings(), P.emailThread()) }),
    }),
    bento({
      id: 'messaging',
      eyebrow: '03 / Messaging apps',
      title: 'WhatsApp, Instagram, Messenger <em>and more</em>',
      lead: 'Connect the apps your customers already use. Each one becomes an inbox, and replies go back on the same app.',
      cards: [
        { span: 3, title: 'WhatsApp', text: 'Answer from the shared inbox, and the customer gets the reply in WhatsApp.', visual: stage({ variant: 'warm', content: whatsappChat, pad: 24 }) },
        { span: 3, title: 'Instagram and Messenger', text: 'Direct messages from Instagram and Facebook Messenger, each in its own inbox.', visual: stage({ content: instagramChat, pad: 24 }) },
        { span: 6, wide: true, title: 'Telegram, LINE, SMS, TikTok and X', text: 'The rest of the apps your customers write from, all in the same list as your chat and email.', visual: stage({ content: P.allChannels({ cols: 3, gutter: 150, only: ['Telegram', 'LINE', 'SMS', 'TikTok', 'X', 'Messenger'] }), pad: 28 }) },
      ],
    }),
    photoBand({
      photo: 'phone',
      alt: 'Two friends at a cafe table, smiling at a message on a phone',
      eyebrow: 'Same channel back',
      title: 'Customers stay <em>where they are</em>',
      lead: 'The Instagram customer gets an Instagram reply. The email customer gets an email from your own address. Nobody is asked to switch apps.',
      ctas: [['See the shared inbox', '/inbox/', 'light']],
    }),
    split({
      flip: true,
      id: 'api',
      eyebrow: '04 / API channel',
      title: 'Anything else, <em>through the API</em>',
      lead: 'Build your own channel with the API and webhooks, like an in-app chat or a form on your site.',
      ticks: [
        '<b>Create conversations and messages</b> from your code',
        '<b>Webhooks</b> for new messages and updates',
        '<b>Works with Magpie</b> like any other channel',
        '<b>A documented API</b> for accounts and users',
      ],
      visual: stage({ variant: 'ink', content: pair(apiCall, P.webhookLog()) }),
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
      title: 'Questions about <em>channels</em>',
      items: [
        ['How many channels can we connect?', 'As many as you need. Each one is an inbox with its own team, hours and settings.'],
        ['Does Magpie work on every channel?', 'Yes. Turn Magpie on, in Draft or Auto, for each inbox you choose.'],
        ['Do you support phone calls?', 'Not yet. Voice is on the way.'],
      ],
    }),
    cta({ eyebrow: 'Channels', title: 'Bring every channel into <em>one inbox</em>', lead: 'Connect chat, email and your messaging apps in minutes. Every reply goes back where the customer wrote.', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Self-host for free', '/open-source/', 'ghost']] }),
  ],
};
