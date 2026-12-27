import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, pair, section, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const SECURITY_EMAIL = 'mailto:security@magpiereply.com';

const report = P.term(
  [
    '<span class="c"># Found a problem? Tell us first.</span>',
    '<span class="p">to:</span>       security@magpiereply.com',
    '<span class="p">include:</span>  what you found and',
    '          how to repeat it',
    '<span class="p">reply:</span>    as soon as we can',
    '<span class="c"># Please keep it private until</span>',
    '<span class="c"># it\'s fixed.</span>',
  ].join('\n'),
  'report.txt',
);

export default {
  path: '/security/',
  title: 'Security',
  description: 'How the MagpieReply AI agent verifies customers, asks before it changes anything, masks personal data and lets you switch it off at any time.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Security']],
      title: "How Magpie protects <em>your customers' data</em>",
      lead: "Magpie checks who it's talking to, asks your team before it changes anything and shows its work on every reply. You set the limits, and you can switch it off at any time.",
      ctas: [['Ask a security question', SECURITY_EMAIL, 'dark'], ['See the rules', '#rules', 'link']],
      note: ['Changes need approval', 'Private data masked', 'Off in one click'],
      visual: stage({ tone: 'feathers', content: pair(V.widget({ title: 'Ledgerly', sub: 'Magpie answers right away', messages: [['in', 'I was charged $49 twice this month?'], ['out', "You're right, Maya: $49 was charged twice on November 1. Would you like me to refund the extra charge?"]] }).replace('background:#8a5a2b">T<', 'background:#0b8168">L<'), P.replyChecks()) }),
    }),
    bento({
      id: 'rules',
      title: 'What Magpie checks <em>before it replies</em>',
      lead: 'These rules are part of how Magpie works, on every plan.',
      cards: [
        { span: 3, title: 'Identity first', text: 'Magpie only looks things up for a customer it has verified: a signed identity check in chat, the sender on email, or a one-time code. Identity is filled in by code, never typed by the AI.', visual: stage({ tone: 'mint', content: V.verifyCode(), pad: 24 }) },
        { span: 3, title: 'Read-only in Stripe and Linear', text: 'There, Magpie only gets the tools the app marks as read-only. Tools that create refunds or change records are never offered to it.', visual: stage({ content: P.toolAccess(), pad: 24 }) },
        { span: 2, title: 'Private data hidden', text: 'Card, bank, ID and passport numbers, emails, phone numbers and IP addresses are replaced with labels before the AI reads a message.', visual: stage({ content: V.redact(), pad: 20 }) },
        { span: 2, title: 'Screening for prompt attacks', text: 'Every customer message is checked for attempts to trick Magpie. Flagged messages never get an automatic reply.', visual: stage({ tone: 'mint', content: V.attack(), pad: 20 }) },
        { span: 2, title: 'Keys stored encrypted', text: "Sign-ins for your apps and Magpie's own keys are stored encrypted, and refreshed before they expire.", visual: stage({ content: P.keysCard(), pad: 20 }) },
        { span: 6, wide: true, title: 'Teams kept apart', text: "Each team's data is kept separate on every row, so one team's Magpie only sees its own conversations, knowledge and apps.", visual: stage({ tone: 'mint', content: P.teamsApart(), pad: 28 }) },
      ],
    }),
    split({
      flip: true,
      id: 'control',
      title: 'See each step, <em>and turn Magpie off at any time</em>',
      lead: 'Magpie starts in Draft mode, and every limit is yours to set.',
      ticks: [
        '<b>Kill switches:</b> turn Magpie off for one inbox or your whole team, in one click',
        '<b>Explain any reply:</b> Traces show the sources it read, the lookups it made and the checks it passed',
        '<b>Spending caps:</b> at your monthly limit, Magpie hands new conversations to your team',
        '<b>Tests before going live:</b> replay your past conversations before Magpie talks to a real customer',
        '<b>Draft mode:</b> your team sends Magpie\'s drafts. Switch to Auto when you trust it.',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ tone: 'feathers', content: pair(P.agentControls(), V.trace()) }),
    }),
    section({
      title: "Actions that need <em>your team's approval</em>",
      lead: 'If you connect your own API, Magpie can ask for a change there. It never sends one by itself. In early access.',
      inner: `<ul class="ticks"><li><span><b>An admin approves each change,</b> or a team you choose</span></li><li><span><b>You see exactly what will be sent</b> before you approve</span></li><li><span><b>Each approved change is sent once,</b> and a request nobody approves ends after 3 days</span></li></ul>`,
    }),
    split({
      id: 'report',
      title: 'Report a <em>security problem</em>',
      lead: "Email us what you found and how to repeat it. We reply as soon as we can. Please don't share it in public until it's fixed.",
      ctas: [['Email security', SECURITY_EMAIL, 'dark']],
      visual: stage({ tone: 'feathers', content: report }),
    }),
    faq({
      title: 'Security <em>questions</em>',
      items: [
        ['Do you train AI models on our data?', "We don't use your conversations to train AI models. Magpie uses Claude through Anthropic's API, and Anthropic's commercial terms say API inputs aren't used to train their models."],
        ['Where is our data stored?', 'MagpieReply runs on our own cloud server, with nightly database backups.'],
        ['Can we delete our data?', "Yes. Delete your account in the app, or <a href=\"mailto:hello@magpiereply.com?subject=Delete%20our%20data\">email us</a> and we'll delete it for you."],
      ],
    }),
    cta({ title: 'Questions about <em>security?</em>', lead: 'Ask us anything about how Magpie handles your customers and your data.', ctas: [['Email security', SECURITY_EMAIL], ['Get started', LINKS.SIGNUP, 'link']], steps: [] }),
  ],
};
