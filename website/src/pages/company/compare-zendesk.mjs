import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, features, hero, pair, stage, stats } from '../../sections.mjs';
import { magpieSideBySide, switching } from './_compare.mjs';
import { billing, brand, exampleMonth, scrollable } from './_visuals.mjs';

const NOT_STATED = 'Not stated on the pricing pages';

export default {
  path: '/compare/zendesk/',
  title: 'MagpieReply vs Zendesk',
  description: 'Compare MagpieReply and Zendesk: AI conversations included in one flat plan versus paying per automated resolution, plus an open source inbox.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Compare'], ['Zendesk']],
      eyebrow: 'Compare',
      title: 'MagpieReply vs <em>Zendesk</em>',
      lead: 'Both give you a help desk and an AI agent. MagpieReply includes AI conversations in one flat plan, checks every reply against your sources, and its inbox is open source.',
      ctas: [['Get started', LINKS.SIGNUP, 'dark'], ['See pricing', '/pricing/', 'line']],
      visual: stage({
        variant: 'blue',
        content: pair(
          exampleMonth({
            label: '5 agents, 1,000 AI answers',
            rows: [
              ['Zendesk Suite Team', '5 agents at $55, billed yearly', '$275', 'dark'],
              ['Automated resolutions', '975 beyond the 25 included, at $1.50', '$1,462.50', 'amber'],
              ['MagpieReply Growth', '10 seats and 1,000 AI conversations', '$149', 'green'],
            ],
          }),
          billing({ seats: [5, 10], ai: [1000, 1000] }),
        ),
      }),
    }),
    scrollable(compare({
      eyebrow: 'Side by side',
      title: 'The short <em>version</em>',
      lead: 'Facts about Zendesk come from zendesk.com/pricing and its AI agents page, read on November 16, 2026.',
      head: ['', `${brand('zendesk')}Zendesk`, 'MagpieReply'],
      rows: [
        ['How the AI is priced', 'Per automated resolution: $1.50 committed, $2.00 pay as you go', 'One flat plan, AI conversations included'],
        ['Included AI', '5 automated resolutions per agent a month (Team plans)', '300 or 1,000 AI conversations a month'],
        ['Seats', '$19 to $115 per agent a month, billed yearly', '3 or 10 seats included, then $15 a seat'],
        ['Fact check on every reply', NOT_STATED, '✓'],
        ['Sources listed on every reply', NOT_STATED, '✓'],
        ['Test before going live', 'Tests against realistic scenarios', 'Replay tests on past conversations'],
        ['See the steps behind a reply', 'Reasoning controls', 'Traces, with time and cost per reply'],
        ['Open source inbox you can self-host', '–', '✓'],
      ],
    }), 600),
    stats({
      items: [
        ['$1.50', 'Zendesk: per committed automated resolution'],
        ['$2.00', 'Zendesk: per pay-as-you-go resolution'],
        ['$149', 'MagpieReply Growth: 1,000 AI conversations'],
        ['$0', 'MagpieReply inbox, self-hosted'],
      ],
      note: 'Example only: Zendesk counts automated resolutions, MagpieReply counts conversations where Magpie replies, so the two units differ.',
    }),
    magpieSideBySide({
      name: 'Zendesk',
      logoName: 'zendesk',
      readFrom: "Zendesk's pricing and AI agents pages",
      their: {
        sources: NOT_STATED.toLowerCase(),
        factCheck: NOT_STATED.toLowerCase(),
        traces: 'reasoning controls',
        tests: 'tests against realistic scenarios',
        openSource: 'no open source inbox to self-host',
      },
    }),
    features({
      title: 'Where Zendesk is <em>ahead</em> today',
      lead: "We'd rather you hear it from us.",
      items: [
        { title: 'A long track record', text: 'Zendesk has run help desks for big teams for years, with a deep feature list.' },
        { title: 'Quality assurance', text: "Zendesk sells AI quality checks for your team's replies. MagpieReply checks Magpie's replies only." },
        { title: 'A huge app marketplace', text: 'Zendesk connects to a long list of apps. MagpieReply reads Stripe and Linear today, with more on the way.' },
      ],
    }),
    switching({ name: 'Zendesk', site: 'help.tidewellcoffee.com' }),
    faq({
      title: 'Questions about switching from <em>Zendesk</em>',
      items: [
        ['Is MagpieReply cheaper than Zendesk?', "For most teams, yes. Zendesk's pricing page lists $1.50 per committed automated resolution beyond the ones included, plus a price per agent. MagpieReply Growth is $149 a month with 1,000 AI conversations and 10 seats, at early access prices."],
        ['Can we keep our Zendesk help center?', 'Yes, while you move. Add it in Settings, AI agent, Knowledge as a website, and Magpie reads it again every day.'],
        ['Can we bring our support email?', 'Yes. Sign in with Google or Microsoft, connect any mail server, or forward your support address to a MagpieReply inbox.'],
        ['Can we try it before we switch?', `Yes. Magpie is free during early access. <a href="${LINKS.SIGNUP}">Sign up</a>, connect one channel and run a replay test.`],
      ],
    }),
    cta({
      eyebrow: 'Switching',
      title: 'Try MagpieReply <em>next to Zendesk</em>',
      lead: 'Connect one channel, point Magpie at your help center and run a replay test.',
      ctas: [['Get started', LINKS.SIGNUP, 'light'], ['See pricing', '/pricing/', 'ghost']],
    }),
  ],
};
