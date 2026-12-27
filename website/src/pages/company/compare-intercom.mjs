import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, features, hero, pair, stage, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { magpieSideBySide, switching } from './_compare.mjs';
import { brand, exampleMonth, scrollable } from './_visuals.mjs';

const NOT_STATED = 'Not stated on the pricing pages';

export default {
  path: '/compare/intercom/',
  title: 'MagpieReply vs Intercom',
  description: 'Compare MagpieReply and Intercom with Fin: flat pricing versus $0.99 per outcome, plus a fact check on every reply.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Compare'], ['Intercom']],
      title: 'MagpieReply vs <em>Intercom</em>',
      lead: 'Both give you an AI agent and a shared inbox. MagpieReply charges one flat price and checks every reply against your sources.',
      ctas: [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']],
      visual: stage({
        tone: 'feathers',
        content: pair(
          exampleMonth({
            label: '1,000 AI answers',
            rows: [
              ['Fin, per outcome', 'Intercom, 1,000 outcomes', '$0.99 each', 'amber'],
              ['Fin cost', 'Before seats', '$990', 'dark'],
              ['MagpieReply Growth', 'Unlimited teammates', '1,000 included', 'blue'],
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
      title: 'The short <em>version</em>',
      lead: 'Facts about Intercom come from intercom.com/pricing and fin.ai/pricing, read on November 16, 2026.',
      head: ['', `${brand('intercom')}Intercom with Fin`, 'MagpieReply'],
      rows: [
        ['How the AI is priced', '$0.99 per Fin outcome', 'One flat plan, AI conversations included'],
        ['What you pay for', 'Each outcome, such as a resolution or a handoff', 'A monthly plan, sized by the conversations Magpie answers'],
        ['Seats', 'Paid per seat, on top of Fin', 'Unlimited teammates on every plan'],
        ['Fact check on every reply', NOT_STATED, '✓'],
        ['Sources listed on every reply', NOT_STATED, '✓'],
        ['Test on past conversations', 'Simulations and regression tests', 'Replay tests on past conversations'],
        ['Every step and its cost in one view', NOT_STATED, 'Traces, with time and cost per reply'],
      ],
    }), 600),
    stats({
      items: [
        ['$0.99', 'Intercom: per Fin outcome'],
        ['50', 'Intercom: minimum outcomes a month, standalone Fin'],
        ['$149', 'MagpieReply Growth: 1,000 AI conversations'],
        ['$399', 'MagpieReply Business: 3,000 AI conversations'],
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
      },
    }),
    features({
      title: 'Where Intercom is <em>ahead</em> today',
      lead: "We'd rather you hear it from us.",
      items: [
        { title: 'Steps that take action', text: 'Fin can finish a task inside a step-by-step workflow. Magpie can ask for a change through your own API, and an admin approves each one first. Both are in early access.' },
        { title: 'A longer track record with staff help', text: 'Intercom sells Copilot as an add-on for agents. MagpieReply includes help for staff in every plan, but it is newer and in early access.' },
        { title: 'A bigger app list', text: 'Fin connects to many help desks and apps. MagpieReply connects to Stripe, Linear, Cal.com, status pages and your own API today, with more on the way.' },
      ],
    }),
    switching({ name: 'Intercom', site: 'help.tidewellcoffee.com' }),
    faq({
      title: 'Questions about switching from <em>Intercom</em>',
      items: [
        ['Is MagpieReply cheaper than Intercom?', "It depends on your volume. Fin costs $0.99 per outcome on Intercom's own pricing page, plus seats, so 1,000 outcomes come to $990. MagpieReply Growth is $149 a month with 1,000 AI conversations and unlimited teammates, at early access prices. Intercom can cost less if you're one person with a few AI answers a month, or if the AI answers a lot of conversations and solves few of them."],
        ['Can we keep our Intercom help center?', 'Yes, while you move. Add it in Settings, AI agent, Knowledge as a website, and Magpie reads it again every day. You can then rebuild it in the MagpieReply help center on your own domain.'],
        ['Does Magpie make things up?', "Every reply is checked against the sources it used before anyone sees it. If Magpie can't back up an answer, it hands the chat to your team with a note."],
        ['Can we try it before we switch?', `Yes. Magpie is free during early access. <a href="${LINKS.SIGNUP}">Sign up</a>, connect one channel and run a replay test.`],
      ],
    }),
    cta({
      title: 'Try MagpieReply <em>next to Intercom</em>',
      lead: 'Connect one channel, point Magpie at your help center and run a replay test.',
      ctas: [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']],
    }),
  ],
};
