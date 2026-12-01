import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, split, stage, stateTag, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const canadaDraft = V.draft({
  text: 'Yes! Orders to Canada arrive in 5 to 8 business days, and duties are included at checkout.',
  sources: [{ icon: 'book', name: 'Shipping to Canada' }],
});

const draftThread = V.app({
  layout: 'two',
  minHeight: 0,
  cols: [V.thread({
    name: 'Sam Patel',
    ch: 'chat',
    badges: [V.pill('Draft mode', 'blue')],
    messages: [
      V.msgIn('Do you ship to Canada? And will I pay duties?', 'Sam Patel · Website chat'),
      canadaDraft,
    ],
  })],
});

export default {
  path: '/features/draft-and-auto/',
  title: 'Draft and Auto',
  description: 'Start with Magpie writing drafts your team sends. Switch an inbox to Auto once a replay test passes. Spending caps, a kill switch and handoffs keep you in control.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['Draft and Auto']],
      eyebrow: `Draft and Auto ${stateTag('beta')}`,
      title: 'Your team sends first. <em>Magpie earns Auto.</em>',
      lead: 'In Draft mode, Magpie writes and your team sends. When a replay test shows it answers like your team, switch that inbox to Auto.',
      note: ['Draft mode first', 'Auto per inbox', 'Spending cap'],
      visual: stage({ variant: 'blue', content: pair(canadaDraft, F.inboxModes()) }),
    }),
    stats({
      items: [
        ['10 or more', 'replies in a replay test before Auto'],
        ['90%', 'of them must pass to unlock Auto'],
        ['2 answers', 'in Auto, then a person takes over'],
        ['$50', 'monthly spending cap to start'],
      ],
    }),
    split({
      id: 'draft',
      eyebrow: '01 / Draft',
      title: 'Magpie writes, <em>your team decides</em>',
      lead: "Magpie's reply waits beside the conversation with its sources and fact check. Send it as is, edit it, or throw it away.",
      ticks: [
        '<b>Send, Edit and Discard</b> on every draft',
        '<b>Sources and the fact check</b> shown beside it',
        '<b>Edits are tracked</b>, so you see how often Magpie is right',
        '<b>Works in every inbox</b> you choose',
      ],
      visual: stage({ variant: 'warm', content: pair(draftThread, V.factCheck({ claims: [['Canada orders arrive in 5 to 8 business days', true], ['Duties are included at checkout', true]] })) }),
    }),
    split({
      flip: true,
      id: 'auto',
      eyebrow: '02 / Auto',
      title: 'Auto, once Magpie has <em>proved itself</em>',
      lead: 'A replay test answers up to 30 past conversations again and grades each one against what your team sent. Auto unlocks when it passes.',
      ticks: [
        '<b>A replay test of at least 10 replies</b> comes first',
        '<b>At least 90%</b> must pass',
        '<b>Chosen for each inbox:</b> Off, Draft or Auto',
        '<b>Refunds, flagged messages and handoffs</b> still wait for a person',
      ],
      link: ['How replay tests work', '/features/tests-and-traces/'],
      visual: stage({ content: pair(V.replay({ same: 24, fine: 4, wrong: 2 }), V.modes({ active: 'auto' })) }),
    }),
    split({
      id: 'handoffs',
      eyebrow: '03 / Handoffs',
      title: 'A person, <em>whenever it matters</em>',
      lead: "Magpie hands the chat to your team when a customer asks for a person, is upset, needs a refund or asks something your sources don't cover.",
      ticks: [
        '<b>A short note</b> so nobody asks the customer twice',
        '<b>After two answers</b>, a customer who still needs help goes to your team',
        '<b>Sent to the team you choose</b>, like Support or Billing',
        '<b>The customer is told</b> a teammate will reply',
      ],
      visual: stage({ variant: 'warm', content: pair(F.handoffThread(), V.handoffNote()) }),
    }),
    bento({
      id: 'control',
      eyebrow: '04 / Control',
      title: 'Spending caps and a <em>kill switch</em>',
      lead: 'Set a monthly spending limit for Magpie. Turn it off for one inbox or for your whole team in one click.',
      cards: [
        { span: 2, title: 'A cap for each team', text: 'This month\'s usage sits on the settings page. When the cap is reached, new chats go to your team.', visual: stage({ content: F.spendCap(), pad: 20 }) },
        { span: 2, title: 'Off in one click', text: 'Turn Magpie off for one inbox, or everywhere at once.', visual: stage({ variant: 'warm', content: F.killSwitch(), pad: 20 }) },
        { span: 2, title: 'Off, Draft or Auto', text: 'Pick the mode and the inboxes Magpie works in, from Settings, AI agent.', visual: stage({ content: V.modes({ active: 'draft' }), pad: 20 }) },
      ],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/knowledge/', icon: 'layers', title: 'Knowledge', text: 'Help center, websites and files.' },
        { href: '/features/fact-check/', icon: 'shield', title: 'Fact check', text: 'Every reply checked against its sources.' },
        { href: '/features/tests-and-traces/', icon: 'flask', title: 'Tests and Traces', text: 'Replay past chats and see every step.' },
      ],
    }),
    faq({
      title: 'Questions about <em>Draft and Auto</em>',
      items: [
        ['Can we use Auto for chat and Draft for email?', 'Yes. Each inbox has its own setting: Off, Draft or Auto.'],
        ['What does Magpie never do alone, even in Auto?', 'Refunds, flagged messages and handoffs always wait for a person on your team.'],
        ['Can we go back to Draft?', 'Any time, for one inbox or all of them, from Settings, AI agent.'],
      ],
    }),
    cta({ title: 'Start in <em>Draft</em> today', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']] }),
  ],
};
