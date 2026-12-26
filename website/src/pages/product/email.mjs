import { LINKS } from '../../layout.mjs';
import { cta, faq, features, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { handoffCard, inboxCard } from '../use-cases/_visuals.mjs';
import * as P from './_visuals.mjs';

const emails = [
  { name: 'Sam Patel', color: '#0ca678', ch: 'email', time: '4m', text: 'Shipping to Canada, and what does it cost?', pills: [V.STATUS.drafted] },
  { name: 'Rosa Lind', color: '#7048e8', ch: 'email', time: '12m', text: 'Wholesale pricing for two cafes', pills: [V.STATUS.handed] },
  { name: 'Ben Okafor', color: '#1971c2', ch: 'email', time: '26m', text: 'Copy of my October invoice please', pills: [V.STATUS.open] },
  { name: 'Mei Tan', color: '#c2255c', ch: 'email', time: '40m', text: 'Re: Change of delivery address', pills: [V.STATUS.drafted] },
];

export default {
  path: '/channels/email/',
  title: 'Email',
  description: 'Turn your support address into a shared inbox where Magpie drafts each reply from your content, and your team sends it from the same address customers know.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Channels', '/channels/'], ['Email']],
      title: 'Open your inbox to <em>replies already written.</em>',
      lead: 'Connect the address your customers write to. Magpie reads each new email and drafts an answer from your content, so your team starts with an edit instead of a blank page.',
      ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']],
      note: ['Google and Microsoft', 'Any mail server', 'Your own address'],
      visual: stage({ tone: 'feathers', content: pair(inboxCard({ title: 'support@tidewellcoffee.com', rows: emails }), V.draft({ text: 'Hi Sam, yes, we ship to Canada. Canada Standard is $14 and takes 5 to 10 business days.', sources: [{ icon: 'book', name: 'Shipping to Canada' }] })) }),
    }),
    split({
      id: 'connect',
      title: 'Keep the address <em>you already have</em>',
      lead: "Sign in with Google or Microsoft, connect another mail server, or forward your address to us. Customers keep writing to the same place, so there's nothing to announce.",
      ticks: [
        '<b>Google and Microsoft</b> sign-in',
        '<b>IMAP and SMTP</b> for any other mail server',
        '<b>Forwarding,</b> if you\'d rather not connect the mailbox',
        '<b>Replies come from your own address</b>',
      ],
      visual: stage({ tone: 'mint', content: P.emailSettings() }),
    }),
    split({
      flip: true,
      id: 'share',
      title: 'One owner for <em>each email</em>',
      lead: "In a shared mailbox it's easy for two people to answer the same email, or for nobody to. Here every email belongs to someone, and everyone can see who.",
      ticks: [
        '<b>Assign</b> to a person or a team',
        '<b>Private notes</b> your customer never sees',
        '<b>Snooze</b> until the day you need to follow up',
        '<b>Rules</b> that send invoices to Billing and quotes to Sales',
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({ content: pair(P.emailThread(), handoffCard({ team: 'Sales', text: 'Wants wholesale prices for two cafes, about 200 cups a day in total. Asked for a call this week.', assignee: 'Dana Kim', color: '#0b7285' })) }),
    }),
    features({
      title: 'What Magpie does <em>with an email</em>',
      lead: 'Email gives people room to ask three things at once, so Magpie takes it step by step.',
      items: [
        { icon: 'search', title: 'Finds the answers', text: 'It searches your help center, website and files for each part of the question.' },
        { icon: 'shield', title: 'Checks the reply', text: 'Every claim has to match a source. If one doesn\'t, a person reads it first.' },
        { icon: 'hand', title: 'Steps back when it should', text: 'Upset customers, refunds and gaps in your content go to your team with a note.' },
      ],
    }),
    links({
      title: 'More <em>channels</em>',
      items: [
        { href: '/channels/website-chat/', icon: 'chat', title: 'Website chat', text: 'A chat box in your own colors.' },
        { href: '/channels/messaging/', icon: 'phone', title: 'WhatsApp and social', text: 'Direct messages from the apps people already use.' },
        { href: '/channels/', icon: 'globe', title: 'All channels', text: 'The full list, plus the API for your own.' },
      ],
    }),
    faq({
      title: 'Questions about <em>email</em>',
      items: [
        ['Will Magpie send emails by itself?', 'Only if you turn on Auto for that address, and only after a replay test shows it answers like your team. Until then it writes drafts and a person presses Send.'],
        ['Can we connect more than one address?', 'Yes. Give sales@, support@ and billing@ an inbox each, with its own team and its own Magpie setting.'],
        ['Do we have to move away from Gmail or Outlook?', 'No. Your mail stays with your provider, and MagpieReply works on top of it.'],
      ],
    }),
    cta({ title: 'Start the day with <em>drafts, already done</em>', lead: 'Connect your support address and read the first few replies Magpie writes.' }),
  ],
};
