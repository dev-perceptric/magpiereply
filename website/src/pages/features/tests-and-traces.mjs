import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const mayaThread = V.app({
  layout: 'two',
  minHeight: 1,
  cols: [V.thread({
    name: 'Maya Chen',
    ch: 'whatsapp',
    badges: [V.pill('View trace', 'blue')],
    messages: [
      V.msgIn('Hi, I think I was charged twice for my last order', 'Maya Chen · WhatsApp · 10:14'),
      V.draft({
        text: 'You\'re right, Maya. Order FG-10411 was charged twice for $34.00 on Nov 9. Would you like me to refund the duplicate?',
        sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'Duplicate charges' }],
        actions: false,
      }),
    ],
  })],
});

export default {
  path: '/features/tests-and-traces/',
  title: 'Tests and Traces',
  description: 'Replay past conversations to see how Magpie would answer, then see every step behind every reply: what it read, looked up and checked, how long it took and what it cost.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['Tests and Traces']],
      state: 'beta',
      title: 'Test Magpie on past conversations <em>before it goes live</em>',
      lead: 'Replay tests show how Magpie would have answered real conversations. Traces show what it read, looked up and checked for every reply, with the time and cost.',
      note: ['Graded on real chats', 'Every step shown', 'Cost per reply'],
      visual: stage({ tone: 'feathers', content: pair(V.replay({ same: 24, fine: 4, wrong: 2 }), F.tracesTable()) }),
    }),
    split({
      id: 'replay',
      title: "Compare Magpie's replies <em>with your team's</em>",
      lead: 'Pick past conversations and Magpie answers them again. Each answer is graded against what your team actually sent.',
      ticks: [
        '<b>Up to 30 past conversations</b> per test',
        '<b>Graded</b> Same, Fine or Wrong',
        "<b>See the wrong ones</b> side by side with your team's reply",
        '<b>Passing unlocks Auto</b> for that inbox',
      ],
      link: ['Draft and Auto', '/features/draft-and-auto/'],
      visual: stage({ tone: 'mint', content: pair(F.replayList(), F.replayCompare()) }),
    }),
    split({
      flip: true,
      id: 'traces',
      title: 'See the steps <em>behind each reply</em>',
      lead: 'Open any reply to see each step Magpie took: what it searched, what it looked up, what it decided, the fact check, and how long each took.',
      ticks: [
        '<b>Searches</b> and the passages it kept',
        '<b>App lookups</b>, read only and for this customer only',
        '<b>The fact check</b> result',
        '<b>Time and AI cost</b> for each reply',
      ],
      visual: stage({ tone: 'feathers', content: pair(mayaThread, V.trace({ title: 'Trace, conversation #2381', cost: '$0.004', result: 'Passed' })) }),
    }),
    bento({
      id: 'outcomes',
      title: 'See how often Magpie is right, <em>and what it costs</em>',
      lead: 'Every draft is tracked, and this month\'s AI spend sits next to your monthly cap on the settings page.',
      cards: [
        {
          span: 3,
          title: 'Sent, edited or discarded',
          text: 'Every draft is tracked: sent as written, edited first, or discarded. In Auto, you see what Magpie solved alone and what it handed off, and why.',
          visual: stage({ content: F.outcomes(), pad: 24 }),
        },
        {
          span: 3,
          title: 'A monthly limit on AI spend',
          text: 'Spend so far this month, against a cap you set for each team. The cost of every reply is in Traces, and new chats go to your team when the cap is reached.',
          visual: stage({ tone: 'mint', content: F.spendCap(), pad: 24 }),
        },
      ],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/knowledge/', icon: 'layers', title: 'Knowledge', text: 'Help center, websites and files.' },
        { href: '/features/fact-check/', icon: 'shield', title: 'Fact check', text: 'Every reply checked against its sources.' },
        { href: '/features/draft-and-auto/', icon: 'bolt', title: 'Draft and Auto', text: 'Your team sends first, then Magpie earns Auto.' },
      ],
    }),
    faq({
      title: 'Questions about <em>tests and traces</em>',
      items: [
        ['Which conversations go into a replay test?', "Recent conversations your team already answered, so Magpie's answer can be compared with the real reply."],
        ['Who can see Traces?', "Admins on your team. Traces never show customers' card or phone numbers, which are hidden first."],
        ['How much does a replay test cost?', 'About the same as answering those conversations once, usually a few cents.'],
      ],
    }),
    cta({ title: 'Test Magpie <em>on your own conversations</em>', ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']] }),
  ],
};
