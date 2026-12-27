import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, features, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { handoffCard } from '../use-cases/_visuals.mjs';
import * as A from '../product/_agent-visuals.mjs';

const chargedTwice = A.procedureCard({
  title: 'Charged twice',
  when: 'The customer says they were charged more than once.',
  steps: [
    ['look', "Find the customer's recent charges", { app: 'stripe' }],
    ['if', 'Two charges match'],
    ['hand', 'Say sorry, and pass it on for a refund', { team: 'Billing', inside: true }],
    ['say', 'Otherwise, explain each charge and its date'],
    ['end', 'Ask if there is anything else'],
  ],
});

export default {
  path: '/features/procedures/',
  title: 'Procedures',
  description: 'Write the steps for a task in plain words, like how to handle a return or a demo request, and Magpie follows them in order on every channel you choose.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['Procedures']],
      state: 'beta',
      title: 'Give Magpie steps to follow <em>for common tasks</em>',
      lead: "Some questions need more than an answer. Tell Magpie what to ask, what to look up and who to pass it to, in the same words you'd use with a new teammate.",
      ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']],
      note: ['Plain words', 'No code', 'Tested before it goes live'],
      visual: stage({ tone: 'feathers', content: chargedTwice }),
    }),
    features({
      id: 'steps',
      cols: 3,
      title: 'The five kinds of step <em>you can use</em>',
      lead: 'You pick a kind, then write one plain sentence. Keeping it this small makes a procedure easy to read months later.',
      items: [
        { icon: 'chat', title: 'Instruction', text: 'What to ask or say, like "Ask for the order number".' },
        { icon: 'search', title: 'Look it up', text: "What to check in Stripe or Linear, for the customer in this chat only." },
        { icon: 'git', title: 'If', text: 'What to do when something is true, and what to do when it isn\'t.' },
        { icon: 'hand', title: 'Hand off', text: 'Which team takes over, and what to tell the customer first.' },
        { icon: 'check', title: 'End', text: 'How to close the task, so Magpie knows it\'s done.' },
        { icon: 'globe', title: 'Per channel', text: 'Run a procedure everywhere, or only on the channels you pick.' },
      ],
    }),
    split({
      id: 'in-a-chat',
      title: 'What a procedure looks like <em>to the customer</em>',
      lead: "Magpie picks the procedure that fits what the customer asked, then works through it one message at a time. The customer never sees a form or a menu.",
      ticks: [
        '<b>It asks one thing at a time,</b> so the chat stays easy to answer',
        "<b>It looks things up itself</b> when the customer's identity is confirmed",
        '<b>It passes on the details</b> it collected, so your team can start right away',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          V.widget({ messages: [['in', "I think I've been charged twice."], ['out', "Sorry about that. I can see two $34.00 charges on November 9, and one looks like a repeat. I'm passing this to our billing team so they can refund it."]] }),
          handoffCard({ team: 'Billing', text: 'Two matching charges of $34.00 on Nov 9 for order FG-10411. Customer has been told Billing will reply.', assignee: 'Dana Kim', color: '#0b7285' }),
        ),
      }),
    }),
    bento({
      id: 'examples',
      title: 'Example <em>procedures</em>',
      lead: "Pick a task your team explains again and again. If you can write it on a sticky note, it'll make a good procedure.",
      cards: [
        { span: 3, tone: 'mint', title: 'A demo request', text: 'Find out what they need before sales joins, so the first call is about them.', visual: stage({ pad: 24, content: A.procedureCard({ title: 'Demo request', when: 'Someone asks for a demo or a sales call.', steps: [['say', 'Ask what they want to use it for'], ['say', 'Ask how big their team is'], ['hand', 'Tell them sales will reply here', { team: 'Sales' }]] }) }) },
        { span: 3, tone: 'mint', title: 'A return', text: 'Check the rule first, then send the right link or the right person.', visual: stage({ pad: 24, content: A.procedureCard({ title: 'Return request', when: 'The customer wants to send something back.', steps: [['say', 'Ask for the order number and the reason'], ['if', 'The item arrived damaged'], ['hand', 'Ask for a photo, then pass it on', { team: 'Support', inside: true }], ['say', 'Otherwise, share the returns link']] }) }) },
      ],
    }),
    split({
      flip: true,
      id: 'safe',
      title: 'Test a procedure <em>before you publish it</em>',
      lead: 'A new procedure starts as a draft. Chat with the draft yourself, then put it live once it does what you meant.',
      ticks: [
        '<b>Drafts stay private</b> until an admin publishes them',
        '<b>Missing details are flagged,</b> like a hand off to a team that no longer exists',
        '<b>Each run is recorded,</b> so you can see which step led to which reply',
        '<b>Earlier versions are kept,</b> in case you want to go back',
      ],
      link: ['How tests and traces work', '/features/tests-and-traces/'],
      visual: stage({ content: V.trace({ title: 'Trace, Charged twice', steps: [['Picked a procedure', 'Charged twice', '210 ms'], ['Looked up Stripe charges', 'Read only, this customer only', '336 ms'], ['Two charges match', 'Took the "if" path', '3 ms'], ['Handed to Billing', 'Note added for the team', '40 ms', 'ok']], cost: '$0.0051', result: 'Handed off' }) }),
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/mcp/', icon: 'code', title: 'MCP', text: 'Ask your own AI app to draft a procedure for you.' },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'The apps Magpie can look things up in.' },
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules for the inbox, like sorting and assigning.' },
      ],
    }),
    faq({
      title: 'Questions about <em>procedures</em>',
      items: [
        ['How is a procedure different from an automation?', 'An automation sorts the inbox: it labels, assigns or sends a saved message when something happens. A procedure guides the talk itself, so Magpie knows what to ask next.'],
        ['Can a procedure give a refund or change an order?', "Only through your own API, and only after an admin approves it. Your team sees exactly what will be sent, and it's sent once. Refunds in Stripe go to your team, with the details already filled in."],
        ['How many can we have?', 'Up to 20 procedures, with up to 30 steps in each.'],
        ['Can Magpie write one for us?', "Yes. Tell it what you need in a sentence and it drafts the steps for you to review. Steps that look something up in an app are the exception, so you'd add those yourself."],
      ],
    }),
    cta({ title: 'Write your <em>first procedure</em>', lead: 'Start with the task your team explains most often.' }),
  ],
};
