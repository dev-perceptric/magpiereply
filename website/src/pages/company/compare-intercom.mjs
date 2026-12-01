import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, features, hero, pair, stage, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { magpieSideBySide, switching } from './_compare.mjs';
import { brand, exampleMonth, scrollable } from './_visuals.mjs';

const NOT_STATED = 'Not stated on the pricing pages';

export default {
  path: '/compare/intercom/',
  title: 'MagpieReply vs Intercom',
  description: 'Compare MagpieReply and Intercom with Fin: flat pricing versus $0.99 per outcome, a fact check on every reply, and an open source inbox.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Compare'], ['Intercom']],
      eyebrow: 'Compare',
      title: 'MagpieReply vs <em>Intercom</em>',
      lead: 'Both give you an AI agent and a shared inbox. MagpieReply charges one flat price, checks every reply against your sources, and its inbox is open source.',
      ctas: [['Get started', LINKS.SIGNUP, 'dark'], ['See pricing', '/pricing/', 'line']],
      visual: stage({
        variant: 'blue',
        content: pair(
          exampleMonth({
            label: '1,000 AI answers',
            rows: [
              ['Fin, per outcome', 'Intercom, 1,000 outcomes', '$0.99 each', 'amber'],
              ['Fin cost', 'Before seats', '$990', 'dark'],
              ['MagpieReply Growth', '10 seats included', '1,000 included', 'blue'],
              ['MagpieReply cost', 'Flat, early access price', '$149', 'green'],
            ],
          }),
          V.draft({
            text: 'Standard orders arrive in 4 to 7 business days. We roast fresh Monday to Thursday, and orders before noon Pacific ship the next business day.',
            sources: [{ icon: 'book', name: 'Shipping and delivery' }, { icon: 'globe', name: 'tidewellcoffee.com/faq' }],
          }),
        ),
      }),
    }),
    scrollable(compare({
      eyebrow: 'Side by side',
      title: 'The short <em>version</em>',
      lead: 'Facts about Intercom come from intercom.com/pricing and fin.ai/pricing, read on November 16, 2026.',
      head: ['', `${brand('intercom')}Intercom with Fin`, 'MagpieReply'],
      rows: [
        ['How the AI is priced', '$0.99 per Fin outcome', 'One flat plan, AI conversations included'],
        ['What you pay for', 'Each outcome, such as a resolution or a handoff', 'Each conversation where Magpie replies, once'],
        ['Seats', 'Paid per seat, on top of Fin', '3 or 10 seats included, then $15 a seat'],
        ['Fact check on every reply', NOT_STATED, '✓'],
        ['Sources listed on every reply', NOT_STATED, '✓'],
        ['Test on past conversations', 'Simulations and regression tests', 'Replay tests on past conversations'],
        ['Every step and its cost in one view', NOT_STATED, 'Traces, with time and cost per reply'],
        ['Open source inbox you can self-host', '–', '✓'],
      ],
    }), 600),
    stats({
      items: [
        ['$0.99', 'Intercom: per Fin outcome'],
        ['50', 'Intercom: minimum outcomes a month, standalone Fin'],
        ['$149', 'MagpieReply Growth: 1,000 AI conversations'],
        ['$0', 'MagpieReply inbox, self-hosted'],
      ],
      note: 'Example only: Intercom counts outcomes, MagpieReply counts conversations where Magpie replies, so the two units differ. Seats are extra on Intercom.',
    }),
    magpieSideBySide({
      name: 'Intercom',
      logoName: 'intercom',
      readFrom: "Intercom's pricing pages",
      their: {
        sources: NOT_STATED.toLowerCase(),
        factCheck: NOT_STATED.toLowerCase(),
        traces: NOT_STATED.toLowerCase(),
        tests: 'simulations and regression tests',
        openSource: 'no open source inbox to self-host',
      },
    }),
    features({
      title: 'Where Intercom is <em>ahead</em> today',
      lead: "We'd rather you hear it from us.",
      items: [
        { title: 'Procedures', text: 'Fin can follow step-by-step workflows today. MagpieReply Playbooks are coming.' },
        { title: 'Copilot for agents', text: 'Intercom sells Copilot as an add-on for agents. MagpieReply Copilot is coming.' },
        { title: 'A bigger app list', text: 'Fin connects to many help desks and apps. MagpieReply reads Stripe and Linear today, with more on the way.' },
      ],
    }),
    switching({ name: 'Intercom', site: 'help.tidewellcoffee.com' }),
    faq({
      title: 'Questions about switching from <em>Intercom</em>',
      items: [
        ['Is MagpieReply cheaper than Intercom?', "For most teams, yes, because Magpie's answers come with the plan instead of a fee for each one. Fin costs $0.99 per outcome on Intercom's own pricing page, plus seats. MagpieReply Growth is $149 a month with 1,000 AI conversations and 10 seats, at early access prices."],
        ['Can we keep our Intercom help center?', 'Yes, while you move. Add it in Settings, AI agent, Knowledge as a website, and Magpie reads it again every day. You can then rebuild it in the MagpieReply help center on your own domain.'],
        ['Does Magpie make things up?', "Every reply is checked against the sources it used before anyone sees it. If Magpie can't back up an answer, it hands the chat to your team with a note."],
        ['Can we try it before we switch?', `Yes. Magpie is free during early access. <a href="${LINKS.SIGNUP}">Sign up</a>, connect one channel and run a replay test.`],
      ],
    }),
    cta({
      eyebrow: 'Switching',
      title: 'Try MagpieReply <em>next to Intercom</em>',
      lead: 'Connect one channel, point Magpie at your help center and run a replay test.',
      ctas: [['Get started', LINKS.SIGNUP, 'light'], ['See pricing', '/pricing/', 'ghost']],
    }),
  ],
};
