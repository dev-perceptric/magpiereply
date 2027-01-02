// The skeleton every compare page shares (/compare/intercom/ and the rest). Each page file brings its own facts.
import bill from '../../../assets/compare.js';
import { LINKS } from '../../layout.mjs';
import { bento, compare, cta, faq, features, hero, links, pair, section, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { brand, exampleMonth, knowledgeMove, scrollable, theirSide } from './_visuals.mjs';

const { compareBills, money, resultsHtml, whole } = bill;

// The day we last checked the facts on these pages against the vendors' own pages. Change it only after reading them again.
export const CHECKED = 'January 2, 2027';

// Every tool we compare with, for the hub and the links at the end of each page. logo only where we have the real one.
export const TOOLS = [
  { id: 'intercom', name: 'Intercom', logo: 'intercom', icon: 'chat', pays: 'Per seat, plus $0.99 per AI outcome', ahead: 'Chat and guides inside a software product', text: 'Seats plus a fee for each thing Fin finishes, next to one flat plan.' },
  { id: 'zendesk', name: 'Zendesk', logo: 'zendesk', icon: 'tag', pays: 'Per agent, plus $1.50 or $2.00 per AI resolution', ahead: 'Large teams with strict routing and many apps', text: 'A deep help desk for big teams, next to a simpler inbox with AI included.' },
  { id: 'freshdesk', name: 'Freshdesk', icon: 'inbox', pays: 'Per agent, plus $49 per 100 AI sessions', ahead: 'Tickets, reply deadlines and a customer portal', text: 'Classic tickets by the agent, next to unlimited teammates.' },
  { id: 'gorgias', name: 'Gorgias', icon: 'store', pays: 'Per ticket, plus about $1.00 per AI interaction', ahead: 'Shopify stores that change orders all day', text: 'Order buttons beside every message, next to AI for the questions before the order.' },
  { id: 'tidio', name: 'Tidio', icon: 'bolt', pays: 'Per conversation, by AI or by people', ahead: 'Small shops that want a free start', text: 'One limit for your team and the AI, next to free replies from your team.' },
  { id: 'help-scout', name: 'Help Scout', icon: 'mail', pays: 'Per user, plus $0.75 per AI resolution', ahead: 'Personal email support at a fair price', text: 'Email that feels personal, next to AI that answers on more channels.' },
];

const SOLVED = 60;
const label = tool => `${tool.logo ? brand(tool.logo) : ''}${tool.name}`;
const list = items => `<ul class="ticks">${items.map(item => `<li><span>${item}</span></li>`).join('')}</ul>`;

function fit({ tool, pickUs, pickThem }) {
  return section({
    id: 'short-answer',
    title: 'Which one <em>should you pick?</em>',
    lead: 'The short answer, before the details.',
    inner: `<div class="fit"><div class="us rv"><h3>Pick MagpieReply if</h3>${list(pickUs)}</div><div class="rv"><h3>Pick ${tool.name} if</h3>${list(pickThem)}</div></div>`,
  });
}

function slider({ name, text, min, max, step, value }) {
  const shown = whole(value) + (name === 'share' ? '%' : '');
  return `<label for="bill-${name}"><span>${text}</span><output for="bill-${name}">${shown}</output></label><input id="bill-${name}" name="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;
}

// Drag the sliders and both bills change. assets/compare.js has the sums.
function calculator({ tool, month, countsTeam, countsSettled = true, billNote }) {
  const sliders = [
    slider({ name: 'people', text: 'People who answer customers', min: 1, max: 30, step: 1, value: month.people }),
    slider({ name: 'answered', text: 'Conversations the AI answers', min: 0, max: 3000, step: 50, value: month.answered }),
    countsSettled ? slider({ name: 'share', text: 'Share the AI settles alone', min: 10, max: 100, step: 5, value: month.share }) : '',
    countsTeam ? slider({ name: 'byTeam', text: 'Conversations only your team answers', min: 0, max: 3000, step: 50, value: month.byTeam }) : '',
  ].join('');
  return section({
    id: 'calculator',
    title: `Your bill on <em>${tool.name} and MagpieReply</em>`,
    lead: 'Move the sliders to match a normal month. Both totals change as you go.',
    inner: `<div class="bill" data-bill="${tool.id}" data-name="${tool.name}"><form>${sliders}</form><div data-results aria-live="polite">${resultsHtml(tool.id, tool.name, month)}</div></div><p class="small note sources">${billNote} MagpieReply is at its monthly price, and it counts every conversation the AI answers, settled or not.${countsSettled ? ` The ${SOLVED}% we start with is only an example, so put in your own number when you know it.` : ''} Tax, phone minutes and message fees are left out.</p>`,
  });
}

// Three made-up teams, priced by the same sums as the calculator.
function examples({ tool, teams, countsSettled = true }) {
  const shown = ({ lines, quote, total }) => (quote ? quote : `<b>${money(total)}</b><br><span class="small">${lines.filter(line => line.amount).map(line => `${line.label}: ${money(line.amount)}`).join('<br>')}</span>`);
  return scrollable(compare({
    id: 'examples',
    title: 'Three teams, <em>priced on both</em>',
    lead: `These teams are made up.${countsSettled ? ` The AI settles ${SOLVED}% of what it answers.` : ' Both prices cover one month.'}`,
    head: ['A normal month', label(tool), 'MagpieReply'],
    rows: teams.map(month => {
      const bills = compareBills(tool.id, { ...month, share: SOLVED });
      const who = month.people === 1 ? '1 person' : `${month.people} people`;
      const byTeam = month.byTeam ? `, ${whole(month.byTeam)} by the team alone` : '';
      return [`<b>${month.who}</b><br>${who}, ${whole(month.answered)} conversations answered by AI${byTeam}`, shown(bills.theirs), shown(bills.ours)];
    }),
  }), 640);
}

// What Magpie shows on every reply. their: what the other tool's own pages say about the same thing, where we found it.
function everyReply({ tool, their = {} }) {
  const line = text => (text ? theirSide(tool.logo, tool.name, text) : '');
  return bento({
    title: 'How Magpie <em>earns your trust</em>',
    lead: `Four things you can check yourself during the trial.${Object.keys(their).length ? ` Under each card is what ${tool.name} says about the same thing.` : ''}`,
    cards: [
      {
        span: 3,
        title: 'A fact check that can stop a reply',
        text: `A second model reads each chat and email reply against its sources. A claim it can't find holds the reply for a person, and you see which claim it was.${line(their.factCheck)}`,
        visual: stage({ tone: 'mint', content: V.factCheck({ claims: [['Arrives in 4 to 7 business days', true], ['Roasted Monday to Thursday', true], ['Free express shipping', false]], passed: false }), pad: 24 }),
      },
      {
        span: 3,
        title: 'Sources on every reply',
        text: `Each reply lists the articles, pages, files and app lookups it used, by name, so your team can check it in one click.${line(their.sources)}`,
        visual: stage({ content: V.sources([{ icon: 'book', name: 'Shipping and delivery', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'tidewellcoffee.com/faq', sub: 'Website', tag: 'Page' }, { app: 'stripe', name: 'Charges for Maya', sub: 'Stripe lookup', tag: 'App' }]), pad: 24 }),
      },
      {
        span: 3,
        title: 'A test it has to pass',
        text: `Magpie starts in Draft mode. To send by itself, it answers at least 10 of your past conversations again and has to pass 90% of them.${line(their.tests)}`,
        visual: stage({ content: V.replay(), pad: 24 }),
      },
      {
        span: 3,
        title: 'Every step, with its time and cost',
        text: `Open any reply in Traces to see what Magpie searched, what it looked up and how the check went.${line(their.traces)}`,
        visual: stage({ tone: 'mint', content: V.trace(), pad: 24 }),
      },
    ],
  });
}

function switching({ tool, moves, readHelp, site }) {
  return [
    features({
      title: `What moves over <em>from ${tool.name}</em>`,
      lead: 'For a team of up to 10, plan on about two weeks, with most of that spent checking drafts while both tools run.',
      items: [
        { icon: 'check', title: 'Comes over', text: moves.over },
        { icon: 'pen', title: 'You set up again', text: moves.byHand },
        { icon: 'file', title: 'Stays behind', text: moves.stays },
      ],
    }),
    steps({
      title: 'How to switch <em>in three steps</em>',
      items: [
        { title: '1. Connect one channel', text: 'Email is usually the easiest, since customers see no change. Sign in with Google or Microsoft, or connect any mail server.', visual: V.channelsGrid(['chat', 'email', 'whatsapp', 'instagram', 'messenger', 'telegram']) },
        { title: '2. Give Magpie your help content', text: readHelp, visual: knowledgeMove(site) },
        { title: '3. Draft first, then Auto', text: 'Your team sends from drafts for a week or two. Magpie can answer alone once it passes the replay test.', visual: V.modes({ active: 'draft' }) },
      ],
    }),
  ].join('\n');
}

function others(tool) {
  return links({
    title: 'More <em>comparisons</em>',
    items: TOOLS.filter(other => other.id !== tool.id).map(other => ({ href: `/compare/${other.id}/`, icon: other.icon, title: `vs ${other.name}`, text: other.text, cta: 'Compare' }))
      .concat({ href: '/compare/', icon: 'list', title: 'All comparisons', text: 'Six tools next to each other, with the same team priced on each.', cta: 'See them all' }),
  });
}

const sourceLinks = sources => sources.map(([name, href]) => `<a class="accent" href="${href}">${name}</a>`).join(', ');

// One compare page. See compare-intercom.mjs for every field.
export function comparePage(spec) {
  const tool = TOOLS.find(({ id }) => id === spec.id);
  const month = { share: SOLVED, byTeam: 0, ...spec.month };
  const bills = compareBills(tool.id, month);
  const who = `${month.people} people, ${whole(month.answered)} AI answers`;
  const row = ({ label: name, math, amount }, tone) => [name, math, money(amount), tone];
  return {
    path: `/compare/${tool.id}/`,
    title: `MagpieReply vs ${tool.name}`,
    description: spec.description,
    scripts: ['site.js', 'compare.js'],
    sections: [
      hero({
        layout: 'split',
        crumbs: [['Home', '/'], ['Compare', '/compare/'], [tool.name]],
        title: `MagpieReply vs <em>${tool.name}</em>`,
        lead: spec.lead,
        ctas: [['Get started', LINKS.SIGNUP], ['Work out your bill', '#calculator', 'link']],
        note: [`Facts last checked ${CHECKED}`, `Where ${tool.name} wins, we say so`],
        visual: stage({
          tone: 'feathers',
          content: pair(
            exampleMonth({
              label: who,
              rows: [
                ...bills.theirs.lines.filter(line => line.amount).map(line => row(line, '')),
                [`${tool.name} total`, 'Before tax', money(bills.theirs.total), 'dark'],
                ['MagpieReply total', bills.ours.lines.map(line => line.label).join(' and '), money(bills.ours.total), 'green'],
              ],
            }),
            V.draft({
              text: 'Standard orders arrive in 4 to 7 business days. We roast fresh Monday to Thursday, and orders before noon Pacific ship the next business day.',
              sources: [{ icon: 'book', name: 'Shipping and delivery' }, { icon: 'globe', name: 'tidewellcoffee.com/faq' }],
            }),
          ),
        }),
      }),
      fit({ tool, ...spec }),
      calculator({ ...spec, tool, month }),
      examples({ tool, ...spec }),
      scrollable(compare({
        id: 'features',
        title: `MagpieReply and ${tool.name}, <em>line by line</em>`,
        lead: `Everything about ${tool.name} comes from its own pages, which are linked under the table.`,
        head: ['', label(tool), 'MagpieReply'],
        rows: spec.rows,
      }), 680).replace('</table></div>', `</table></div><p class="small note sources">Read between December 31, 2026 and ${CHECKED}: ${sourceLinks(spec.sources)}. Prices and plans change, so check them before you buy. Did we get something wrong? <a class="accent" href="${LINKS.CONTACT}">Tell us</a> and we'll fix it.</p>`),
      everyReply({ tool, ...spec }),
      features({ title: `Where ${tool.name} is <em>ahead</em> today`, lead: "We'd rather you hear it from us.", items: spec.ahead }),
      switching({ tool, ...spec }),
      faq({ title: `Questions about <em>MagpieReply and ${tool.name}</em>`, items: spec.questions }),
      others(tool),
      cta({
        title: `Try MagpieReply <em>next to ${tool.name}</em>`,
        lead: `Keep ${tool.name} running, connect one channel here, and read a week of drafts before you decide.`,
        ctas: [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']],
      }),
    ],
  };
}

// Our side of the rows most tables share, so all the pages say the same thing about MagpieReply.
export const OURS = {
  price: 'One flat plan: $49, $149 or $399 a month',
  team: 'Unlimited on every plan',
  aiPrice: 'Included: 300, 1,000 or 3,000 AI conversations a month',
  aiUnit: 'A conversation the AI answers, for 7 days, settled or not',
  over: 'Your team takes over, or you buy 100 more for $20. Nothing is added by itself',
  trial: '14 days, no card. No free plan',
  check: 'A second model checks each chat and email reply, and holds it if a claim has no source',
  sources: 'Listed on every reply',
  tests: 'Replay tests on your past conversations, and Auto stays locked below 90%',
  steps: 'Traces, with the time and cost of each step',
  actions: 'Looks things up in Stripe and Linear. Changes go through your own API, and an admin approves each one',
  voice: 'Included. Each minute uses one credit',
  channels: 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, SMS, TikTok, X and an API channel, on every plan',
  helpCenter: 'Included, on your own domain',
  deadlines: 'Not available',
  portal: 'Not available',
  apps: 'A short list: Stripe, Linear, Slack, Cal.com, Dialogflow and your own API',
  hipaa: "Not available, so please don't use it for patient details",
  stage: 'New, and still in early access',
};

export const TRIAL_ANSWER = `Yes. You get 14 days free with 300 credits, and no card is needed. <a class="accent" href="${LINKS.SIGNUP}">Sign up</a>, connect one channel and keep your current tool running while you test.`;

// The hub at /compare/: every tool in one table, with the same team priced on each.
export function hubSections() {
  const month = { people: 5, answered: 600, share: SOLVED, byTeam: 200 };
  const ours = compareBills('intercom', month).ours;
  const rows = TOOLS.map(tool => {
    const { theirs } = compareBills(tool.id, month);
    return [`<a class="accent" href="/compare/${tool.id}/">${label(tool)}</a>`, tool.pays, `<b>${money(theirs.total)}</b>`, tool.ahead];
  });
  return [
    scrollable(compare({
      id: 'table',
      title: 'Six tools, <em>one example team</em>',
      lead: `Five people, 600 conversations a month answered by AI (${SOLVED}% of them settled without a person) and 200 answered by the team alone.`,
      head: ['', 'How you pay', 'Example month', 'Where it shines'],
      us: -1,
      rows: [...rows, ['<b>MagpieReply</b>', 'One flat plan, with AI conversations included', `<b>${money(ours.total)}</b>`, 'Small teams with many repeat questions, and AI replies you can check']],
    }), 760).replace('</table></div>', `</table></div><p class="small note sources">Each tool is on its cheapest plan with chat and AI, from its own pricing page, read on ${CHECKED}. Intercom, Zendesk, Freshdesk and Help Scout are at their yearly-billed prices, and the rest are monthly. Free AI for new accounts is left out. The tools count AI use in different ways, and each page explains how.</p>`),
    links({
      title: 'Pick the tool <em>you use today</em>',
      lead: 'Each page has a bill calculator, a full feature table and a plain list of where the other tool is better.',
      items: TOOLS.map(tool => ({ href: `/compare/${tool.id}/`, icon: tool.icon, title: `vs ${tool.name}`, text: tool.text, cta: 'Compare' })),
    }),
  ];
}
