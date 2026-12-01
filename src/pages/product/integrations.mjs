import { logo } from '../../kit.mjs';
import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, logos, pair, section, split, stage, stateTag, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Browse apps', '#directory', 'line']];

const linearDraft = `<div class="ui">${V.draft({
  text: 'Thanks for letting us know. That export problem was fixed on Tuesday, so it should work now. If it still fails, reply here and a teammate will take a look.',
  sources: [{ app: 'linear', name: 'Searched "CSV export fails"' }],
})}</div>`;

const stripeThread = V.app({
  layout: 'two',
  minHeight: 0,
  cols: [V.thread({
    name: 'Maya Chen',
    ch: 'chat',
    badges: [V.pill('Signed in', 'green', 'dot')],
    messages: [
      V.msgIn('I was charged $49 twice this month?', 'Maya Chen · Website chat'),
      V.draft({
        text: "You're right, Maya: $49 was charged twice on November 1. Would you like me to refund the extra charge? It takes 5 to 10 business days to reach your card.",
        sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'Refund timing' }],
      }),
    ],
  })],
});

// The apps directory: what Magpie can look up today, and what comes next.
const DIRECTORY = [
  ['Payments', [['Stripe', 'stripe', 'Finds recent charges and double payments for the customer who is asking.', 'beta'], ['PayPal', '', 'Checks payments and refund status on PayPal orders.'], ['Square', '', 'Looks up Square payments and receipts.'], ['Chargebee', '', 'Reads plans, invoices and renewal dates.'], ['Paddle', '', 'Checks subscriptions and transactions sold through Paddle.']]],
  ['Stores', [['Shopify', 'shopify', 'Finds orders, shipping status and returns for the shopper.'], ['Recharge', '', 'Reads subscription orders for the shopper.'], ['ShipStation', '', 'Gets tracking links and shipment status.']]],
  ['CRM', [['HubSpot', 'hubspot', 'Shows the account, owner and open deals next to the ticket.'], ['Attio', '', 'Reads company and person records.'], ['Pipedrive', '', "Shows deals and owners for the customer's company."], ['Omniscient', '', 'Brings in account facts and deals. Built by the same team.']]],
  ['Engineering', [['Linear', 'linear', 'Checks whether a reported bug is known or already fixed.', 'beta'], ['GitHub', 'github', 'Checks recent releases for the version a customer mentions.'], ['GitLab', '', 'Checks recent deploys when a bug report comes in.'], ['Jira', '', 'Checks whether a reported bug has a matching Jira issue.'], ['Sentry', '', 'Looks for errors that match what the customer saw.'], ['Datadog', '', 'Checks service health when many people report the same problem.'], ['Vercel', '', 'Checks recent deploys when a bug report comes in.']]],
  ['Docs and data', [['Confluence', '', 'Reads internal docs so answers match how your product works.'], ['Notion', '', 'Reads your Notion pages as knowledge.'], ['Box', '', 'Reads files you share with the agent as knowledge.'], ['Supabase', '', 'Reads account rows you allow, like plan or usage.'], ['Airtable', '', 'Looks up rows in a base you choose.'], ['PostHog', '', 'Checks what a user did in your product before writing in.']]],
];

const tile = ([name, logoName, text, state = 'soon']) => `<div class="ui-chan" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="lg">${logoName ? logo(logoName) : `<b style="font-size:15px;color:var(--ink-2)">${name[0]}</b>`}</span>${stateTag(state)}</div><b>${name}</b><p style="font-size:12.5px;color:var(--ink-2);line-height:1.45">${text}</p></div>`;

const directory = DIRECTORY.map(([group, apps]) => `<div class="rv" style="margin-top:36px"><span class="eyebrow">${group}</span><div class="ui" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px">${apps.map(tile).join('')}</div></div>`).join('');

export default {
  path: '/integrations/',
  title: 'Integrations',
  description: "Connect Stripe and Linear to Magpie in one click. Magpie only reads, and only the records of the customer it's talking to. Slack, Dialogflow, Google Translate, dashboard apps and webhooks come with the inbox.",
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Integrations']],
      eyebrow: 'Integrations',
      title: 'Connect your tools in one click. <em>Magpie only reads.</em>',
      lead: "Click Connect, approve MagpieReply on the app's own sign-in page, and you're done. Magpie can then look things up for the customer it's talking to.",
      ctas: CTAS,
      note: ['One-click sign-in', 'Read-only', 'This customer only'],
      visual: stage({ variant: 'blue', content: pair(P.appsSettings(), P.linearFixed()) }),
    }),
    logos({
      text: 'Lookups for Magpie, plus the apps that come with the inbox',
      items: [
        { logo: 'stripe', name: 'Stripe' },
        { logo: 'linear', name: 'Linear' },
        { logo: 'slack', name: 'Slack' },
        { logo: 'dialogflow', name: 'Dialogflow' },
        { logo: 'googletranslate', name: 'Google Translate' },
        { icon: 'layers', name: 'Dashboard apps' },
        { icon: 'code', name: 'Webhooks and API' },
        { logo: 'hubspot', name: 'HubSpot', soon: true },
        { logo: 'shopify', name: 'Shopify', soon: true },
      ],
    }),
    steps({
      id: 'connect',
      eyebrow: '01 / Connect',
      title: "Sign in once. <em>That's the whole setup.</em>",
      lead: "Click Connect and the app's own sign-in page opens. Approve MagpieReply there, and you're back on your settings page with the app connected. No API keys to find, copy or paste.",
      items: [
        { title: 'Click Connect', text: 'Settings, AI agent, Apps. Each team connects its own account.', visual: P.appsSettings({ connectLinear: true }) },
        { title: "Approve on the app's own page", text: "You approve MagpieReply on the app's own sign-in page, never in a form of ours.", visual: P.connectFlow(), variant: 'warm' },
        { title: 'Connected, and easy to undo', text: 'Keys are stored encrypted and refreshed before they expire. Disconnect any time from the same page.', visual: P.connected() },
      ],
    }),
    split({
      id: 'read-only',
      eyebrow: '02 / Read-only',
      title: 'Magpie looks. <em>It never changes a thing.</em>',
      lead: "Magpie only uses tools an app marks as read-only. Lookups about a customer use their verified email, filled in by code, so Magpie can't look up anyone else.",
      ticks: [
        '<b>Tools that change data</b> are never offered to Magpie',
        '<b>Lookups only for the signed-in customer</b>, or one who proved it by email code',
        '<b>Issue links, ids and internal comments</b> are never shared with customers',
        '<b>Every lookup</b> shows up on the Traces page',
      ],
      link: ['How we keep it safe', '/security/'],
      visual: stage({ variant: 'ink', content: pair(P.toolAccess(), V.trace()) }),
    }),
    split({
      flip: true,
      id: 'stripe',
      eyebrow: '03 / Stripe',
      state: 'beta',
      title: '"Was I charged twice?" <em>answered in seconds</em>',
      lead: "Magpie checks the customer's recent charges in your own Stripe account and spots double payments. Refunds stay with your team.",
      ticks: [
        '<b>Each charge explained</b> with its date and amount',
        '<b>Double payments</b> found and flagged',
        '<b>Refunds of $50 or more</b> go to a teammate to review',
        '<b>Bank disputes</b> go straight to Billing',
      ],
      visual: stage({ variant: 'warm', content: pair(V.stripeCharges({ customer: 'maya@brightline.io', rows: [['in_1QxA', 'Nov 1, Team plan', '$49.00', 'Paid', false], ['in_1QxB', 'Nov 1, Team plan', '$49.00', 'Duplicate', true], ['in_1Pw9', 'Oct 1, Team plan', '$49.00', 'Paid', false]] }), stripeThread) }),
    }),
    split({
      id: 'linear',
      eyebrow: '04 / Linear',
      state: 'beta',
      title: 'Tell customers when a bug <em>is fixed</em>',
      lead: 'When a customer reports a problem, Magpie checks Linear for a matching issue and tells them its status in plain words.',
      ticks: [
        '<b>Whether the bug is known</b>, or already fixed',
        "<b>Searches only your own team's issues</b>",
        '<b>No issue links</b>, ids or teammate names shared',
        '<b>New problems</b> go to your team with a note',
      ],
      visual: stage({ content: pair(P.linearFixed(), linearDraft) }),
    }),
    bento({
      id: 'core',
      eyebrow: 'With the inbox',
      title: 'Apps your team <em>already uses</em>',
      lead: 'These come with the open source inbox, on every plan and when you host it yourself.',
      cards: [
        { span: 6, wide: true, state: 'live', title: 'Slack', text: 'Each new conversation opens a thread in the Slack channel you pick. Reply in the thread, and the customer gets your answer on their own channel.', visual: stage({ content: P.slackThread(), pad: 28 }) },
        { span: 2, state: 'live', title: 'Dialogflow', text: 'Connect a Dialogflow bot to an inbox. It answers first and hands the chat to your team.', visual: stage({ variant: 'warm', content: P.dialogflowCard(), pad: 20 }) },
        { span: 2, state: 'live', title: 'Google Translate', text: "Translate a customer's message into your language in one click.", visual: stage({ content: P.translateCard(), pad: 20 }) },
        { span: 2, state: 'live', title: 'Dashboard apps', text: 'Show your own page beside each conversation, with the customer passed in.', visual: stage({ variant: 'warm', content: P.dashboardApp(), pad: 20 }) },
        { span: 6, wide: true, state: 'live', title: 'Webhooks and API', text: 'Send events like new messages and resolved conversations to your own URL, and build on the full API.', href: '/channels/#api', linkText: 'See the API channel', visual: stage({ variant: 'ink', content: P.webhookLog(), pad: 28 }) },
      ],
    }),
    section({
      id: 'directory',
      eyebrow: 'Directory',
      title: 'Every app <em>Magpie can use</em>',
      lead: 'Magpie reaches each app through MCP, an open standard for giving AI safe access to other apps. Stripe and Linear are in early access. The rest are on the way.',
      inner: directory,
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'The AI agent that uses these apps to answer with facts.' },
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Every channel in one place.' },
        { href: '/security/', icon: 'shield', title: 'Security', text: "How we keep each team's data apart." },
      ],
    }),
    faq({
      title: 'Questions about <em>apps</em>',
      items: [
        ['Can Magpie change anything in my apps?', 'No. Magpie only gets the tools an app marks as read-only. Tools that create refunds or update issues are never offered to it.'],
        ['Which apps work today?', 'Stripe and Linear, in early access, for Magpie lookups. Slack, Dialogflow, Google Translate, dashboard apps and webhooks come with the inbox. HubSpot and Shopify are next, and the rest of the list is on the way.'],
        ['How does Magpie know which customer it is?', "The customer's verified email is filled in by code, never typed by the AI. Visitors who aren't signed in can prove who they are with a 6-digit email code."],
        ['Can I disconnect an app?', 'Any time, from Settings, AI agent, Apps. Disconnecting removes the stored keys right away.'],
      ],
    }),
    cta({ eyebrow: 'Integrations', title: 'Give Magpie <em>the facts</em>', lead: 'Connect Stripe or Linear in one click, and Magpie answers billing and bug questions from your own records.', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Browse apps', '#directory', 'ghost']] }),
  ],
};
