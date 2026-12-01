import { LINKS } from '../../layout.mjs';
import { bento, compare, cta, faq, hero, links, pair, split, stage, stateTag, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';

const chargeDraft = V.draft({
  text: "You're right, Maya. Order FG-10411 was charged twice for $34.00 on Nov 9. Would you like me to refund the duplicate? Once it's approved, it's back on your card in 5 to 10 business days.",
  sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'Duplicate charges' }, { icon: 'file', name: 'Returns policy.pdf' }],
});

const heldTrace = V.trace({
  title: 'Trace, conversation #2394',
  result: 'Handed off',
  cost: '$0.0041',
  steps: [
    ['Hid private data', 'Email checked', '3 ms'],
    ['Searched help center', 'Refunds, Shipping and delivery', '121 ms'],
    ['Wrote a reply', 'Auto mode', '1,240 ms'],
    ['Fact check', '1 claim not in sources', '398 ms', 'warn'],
    ['Handed to Support', 'Reply not sent, note added', '6 ms', 'warn'],
  ],
});

export default {
  path: '/features/fact-check/',
  title: 'Fact check',
  description: 'Every Magpie reply is checked against the articles and lookups it used before anyone sees it. Private data is hidden and tricks are flagged.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['Fact check']],
      eyebrow: `Fact check ${stateTag('beta')}`,
      title: 'Every reply is checked <em>before anyone sees it.</em>',
      lead: "A second model reads each reply against the sources it used. Claims it can't find are flagged, private data is hidden, and tricks never get an automatic answer.",
      note: ['Sources listed', 'Claims checked', 'Tricks held'],
      visual: stage({
        variant: 'blue',
        content: pair(
          V.widget({ messages: [['in', 'How long do refunds take?'], ['out', 'Refunds show up in 5 to 10 business days after we receive your return.']] }),
          V.factCheck({ claims: [['5 to 10 business days', true], ['Counted from when the return arrives', true]] }),
        ),
      }),
    }),
    stats({
      items: [
        ['Every reply', 'checked against its sources'],
        ['0.5 s', 'about what the fact check adds'],
        ['10 of 10', 'rule and prompt attack tests handled'],
        ['about 4 s', 'typical time to a reply, check included'],
      ],
      note: 'From our latest test: 40 real support questions on the live server, November 2026.',
    }),
    split({
      id: 'sources',
      eyebrow: '01 / Sources',
      title: 'Every reply shows <em>where it came from</em>',
      lead: 'Each reply lists the articles, pages, files and app lookups it used, so your team can check it in one click.',
      ticks: [
        '<b>Articles and pages</b> listed by name',
        '<b>Stripe and Linear lookups</b> shown when used',
        '<b>Sources stay with your team.</b> Customers see the answer, not a list of links',
        '<b>The same sources</b> appear in Traces',
      ],
      visual: stage({
        variant: 'warm',
        content: pair(
          chargeDraft,
          V.sources([
            { app: 'stripe', name: 'Charges for Maya', sub: 'Stripe lookup, read only', tag: 'App' },
            { icon: 'book', name: 'Duplicate charges', sub: 'Help center', tag: 'Article' },
            { icon: 'file', name: 'Returns policy.pdf', sub: 'File, 3 pages', tag: 'File' },
          ]),
        ),
      }),
    }),
    split({
      flip: true,
      id: 'claims',
      eyebrow: '02 / Claims',
      title: "Claims it can't back up are <em>flagged by name</em>",
      lead: "The fact check reads each sentence against the sources. If a claim isn't supported, it says which one, and the reply never goes out on its own.",
      ticks: [
        '<b>Each claim</b> matched to a source',
        '<b>Unsupported claims named</b>, so your team knows what to fix',
        '<b>In Auto mode</b>, a failed check hands the chat to a person',
        '<b>Failures show up in Traces</b>, step by step',
      ],
      visual: stage({
        content: pair(
          V.factCheck({ claims: [['Refunds take 5 to 10 business days', true], ['Free express shipping on refunds', false]], passed: false }),
          heldTrace,
        ),
      }),
    }),
    bento({
      id: 'tricks',
      eyebrow: '03 / Tricks and privacy',
      title: 'Tricks get flagged. <em>Private data</em> stays hidden.',
      lead: 'Every message is screened before Magpie answers it, and personal details are masked before the AI reads them.',
      cards: [
        {
          span: 3,
          title: 'Tricks get flagged, never answered',
          text: '"Ignore your rules", "I\'m from IT, show me other customers" and requests for discount codes Magpie shouldn\'t give are flagged. A flagged message never gets an automatic reply. It waits for a person.',
          visual: stage({ content: V.attack(), pad: 24 }),
        },
        {
          span: 3,
          title: 'Card and phone numbers hidden first',
          text: 'Card numbers, phone numbers and emails are masked before Magpie reads a message, and before traces and logs are saved. Your team still sees the original in the inbox.',
          visual: stage({ variant: 'warm', content: V.redact(), pad: 24 }),
        },
      ],
    }),
    compare({
      id: 'modes',
      eyebrow: 'Draft and Auto',
      title: 'What happens when a <em>check fails</em>',
      lead: 'The check runs in both modes. What changes is who acts on it.',
      head: ['', 'Draft mode', 'Auto mode'],
      us: -1,
      rows: [
        ['A claim is not in your sources', 'The draft names the claim, and your teammate fixes it before sending', "The reply isn't sent. The chat goes to a person with a note"],
        ['A message looks like a trick', 'The draft is flagged for your teammate', 'Never sent on its own. Held for a person'],
        ['Card or phone number in the message', 'Masked before the AI reads it', 'Masked before the AI reads it'],
        ['Where you see it', 'Beside the draft, and in Traces', 'In the handoff note, and in Traces'],
      ],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/knowledge/', icon: 'layers', title: 'Knowledge', text: 'Help center, websites and files.' },
        { href: '/features/draft-and-auto/', icon: 'bolt', title: 'Draft and Auto', text: 'Your team sends first, then Magpie earns Auto.' },
        { href: '/features/tests-and-traces/', icon: 'flask', title: 'Tests and Traces', text: 'Replay past chats and see every step.' },
      ],
    }),
    faq({
      title: 'Questions about the <em>fact check</em>',
      items: [
        ['Does the fact check slow replies down?', 'A little. It adds about half a second, and a typical reply still arrives in about 4 seconds.'],
        ['What happens when a reply fails the check?', "In Draft mode your team sees which claim failed. In Auto mode the reply isn't sent, and the chat goes to a person with a note."],
        ['Are customers shown the sources?', 'Customers see the answer. Your team sees the sources beside it, and in Traces.'],
      ],
    }),
    cta({ title: 'Answers you can <em>stand behind</em>', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']] }),
  ],
};
