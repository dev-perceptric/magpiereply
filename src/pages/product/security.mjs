import { bento, cta, faq, hero, pair, section, split, stage, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const GITHUB = 'https://github.com/dev-perceptric/magpiereply';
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
  description: 'How the MagpieReply AI agent verifies customers, only reads from your apps, masks personal data and lets you switch it off at any time.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Security']],
      eyebrow: 'Security',
      title: 'An AI agent you can trust <em>with your customers.</em>',
      lead: "Magpie checks who it's talking to, only reads from your apps and shows its work on every reply. You set the limits, and you can switch it off at any time.",
      ctas: [['Ask a security question', SECURITY_EMAIL, 'dark'], ['Read the code', GITHUB, 'line']],
      note: ['Read-only apps', 'Private data masked', 'Off in one click'],
      visual: stage({ variant: 'blue', content: pair(V.widget({ title: 'Ledgerly', sub: 'Magpie answers right away', messages: [['in', 'I was charged $49 twice this month?'], ['out', "You're right, Maya: $49 was charged twice on November 1. Would you like me to refund the extra charge?"]] }).replace('background:#8a5a2b">T<', 'background:#2450ff">L<'), P.replyChecks()) }),
    }),
    stats({
      items: [
        ['10 of 10', 'rule and prompt attack tests handled'],
        ['Read only', 'every tool Magpie gets in your apps'],
        ['6 digits', 'emailed code before an account lookup'],
        ['Every reply', 'checked against its sources'],
      ],
      note: 'From the 40-conversation trial on the live server, November 2026.',
    }),
    bento({
      id: 'rules',
      eyebrow: 'Built in',
      title: 'Built so a wrong step is <em>hard to take</em>',
      lead: 'These rules are part of how Magpie works, on every plan.',
      cards: [
        { span: 3, title: 'Identity first', text: 'Magpie only looks things up for a customer it has verified: a signed identity check in chat, the sender on email, or a one-time code. Identity is filled in by code, never typed by the AI.', visual: stage({ variant: 'warm', content: V.verifyCode(), pad: 24 }) },
        { span: 3, title: 'Read-only apps', text: 'Magpie only gets the tools an app marks as read-only. Tools that create refunds or change records are never offered to it.', visual: stage({ content: P.toolAccess(), pad: 24 }) },
        { span: 2, title: 'Private data hidden', text: 'Card, bank, ID and passport numbers, emails, phone numbers and IP addresses are replaced with labels before the AI reads a message.', visual: stage({ content: V.redact(), pad: 20 }) },
        { span: 2, title: 'Screening for prompt attacks', text: 'Every customer message is checked for attempts to trick Magpie. Flagged messages never get an automatic reply.', visual: stage({ variant: 'warm', content: V.attack(), pad: 20 }) },
        { span: 2, title: 'Keys stored encrypted', text: "Sign-ins for your apps and Magpie's own keys are stored encrypted, and refreshed before they expire.", visual: stage({ content: P.keysCard(), pad: 20 }) },
        { span: 6, wide: true, title: 'Teams kept apart', text: "Each team's data is kept separate on every row, so one team's Magpie only sees its own conversations, knowledge and apps.", visual: stage({ variant: 'warm', content: P.teamsApart(), pad: 28 }) },
      ],
    }),
    split({
      flip: true,
      id: 'control',
      eyebrow: 'You stay in control',
      title: 'See everything and <em>stop anything</em>',
      lead: 'Magpie starts in Draft mode, and every limit is yours to set.',
      ticks: [
        '<b>Kill switches:</b> turn Magpie off for one inbox or your whole team, in one click',
        '<b>Explain any reply:</b> Traces show the sources it read, the lookups it made and the checks it passed',
        '<b>Spending caps:</b> at your monthly limit, Magpie hands new conversations to your team',
        '<b>Tests before going live:</b> replay your past conversations before Magpie talks to a real customer',
        '<b>Draft mode:</b> your team sends Magpie\'s drafts. Switch to Auto when you trust it.',
        '<b>Self-host the inbox</b> to keep conversations on your own hardware',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ variant: 'ink', content: pair(P.agentControls(), V.trace()) }),
    }),
    section({
      eyebrow: 'Coming next',
      title: 'Actions, <em>with approvals</em>',
      lead: 'When Magpie learns to take actions, like a refund, they will come with the same care.',
      inner: P.comingChips(['Money and account changes wait for a person on your team', 'Amount limits and daily caps on every action', 'Every step logged on the conversation']),
    }),
    split({
      id: 'report',
      eyebrow: 'Report a security issue',
      title: 'Found a problem? <em>Tell us first.</em>',
      lead: "Email us what you found and how to repeat it. We reply as soon as we can. Please don't share it in public until it's fixed.",
      ctas: [['Email security', SECURITY_EMAIL, 'dark'], ['Read the code', GITHUB, 'line']],
      visual: stage({ variant: 'ink', content: report }),
    }),
    faq({
      title: 'Security <em>questions</em>',
      items: [
        ['Do you train AI models on our data?', "We don't use your conversations to train AI models. Magpie uses Claude through Anthropic's API, and Anthropic's commercial terms say API inputs aren't used to train their models."],
        ['Where is our data stored?', 'MagpieReply Cloud runs on our own cloud server, with nightly database backups. If you self-host, everything stays on your own servers.'],
        ['Can we delete our data?', "Yes. Delete your account in the app, or <a href=\"mailto:hello@magpiereply.com?subject=Delete%20our%20data\">email us</a> and we'll delete it for you."],
        ['Can we read the code?', 'Yes. The inbox is open source under the MIT license. <a href="https://github.com/dev-perceptric/magpiereply">Read it on GitHub</a>.'],
      ],
    }),
    cta({ eyebrow: 'Security', title: 'Questions about <em>security?</em>', lead: 'Ask us anything about how Magpie handles your customers and your data.', ctas: [['Email security', SECURITY_EMAIL, 'light'], ['Read the code', GITHUB, 'ghost']] }),
  ],
};
