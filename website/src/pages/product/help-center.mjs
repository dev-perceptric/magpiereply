import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, section, split, stage, stats, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Try the demo', LINKS.DEMO, 'line']];

// Magpie's draft, citing the help center article it used.
const citedDraft = (text, articles) => `<div class="ui">${V.draft({ text, sources: articles.map(name => ({ icon: 'book', name })) })}</div>`;

const canadaDraft = citedDraft(
  'Yes, we ship to Canada. Canada Standard is $14 and takes 5 to 10 business days.',
  ['Shipping to Canada and the UK'],
);

export default {
  path: '/help-center/',
  title: 'Help center',
  description: 'Publish help articles on your own domain, in more than one language. Customers search them, and Magpie answers from them.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Help center']],
      eyebrow: 'Help center',
      title: 'A help center your customers and <em>Magpie</em> both read.',
      lead: 'Write an article once. Customers find it on your help site, and Magpie uses it to answer the next person who asks.',
      ctas: CTAS,
      note: ['Your own domain', 'Any language', 'Included in every plan'],
      visual: stage({ variant: 'blue', content: pair(V.helpCenter(), canadaDraft) }),
    }),
    stats({
      items: [
        ['15 min', 'until Magpie knows a new article'],
        ['Your domain', 'like help.yourcompany.com'],
        ['Any language', 'with a version of each article'],
        ['Included', 'with every plan, and in the open source core'],
      ],
    }),
    split({
      id: 'publish',
      eyebrow: '01 / Publish',
      title: 'Write it once, publish it on <em>your own domain</em>',
      lead: "Write in a simple editor and sort articles into categories. Keep drafts until they're ready, then publish with one click.",
      ticks: [
        '<b>Your own address</b>, like help.yourcompany.com',
        '<b>Your own logo and colors</b>',
        "<b>Drafts</b> until they're ready, and archive old articles",
        '<b>More than one help center</b>, each with its own brand',
      ],
      visual: stage({ variant: 'warm', content: pair(P.articleList(), P.portalSettings()) }),
    }),
    bento({
      id: 'languages',
      eyebrow: '02 / Languages',
      title: "Speak your customers' <em>language</em>",
      lead: 'Add a language and publish a version of each article in it. Customers pick their language on the help site.',
      cards: [
        { span: 3, title: 'One help center, many languages', text: 'Track which articles have a version in each language, and publish them as they are ready.', visual: stage({ content: P.languages(), pad: 24 }) },
        { span: 3, title: 'Each language has its own address', text: 'Spanish readers land on the Spanish help site, with the same categories and search.', visual: stage({ variant: 'warm', content: P.portalSpanish(), pad: 24 }) },
      ],
    }),
    split({
      flip: true,
      id: 'search',
      eyebrow: '03 / Search',
      title: 'Found where customers <em>already look</em>',
      lead: 'Customers can search your help site, or find articles through a search engine. Popular articles also show inside the chat widget.',
      ticks: [
        '<b>Search on every page</b> of your help site',
        '<b>Popular articles in the chat widget</b>, before a customer types',
      ],
      visual: stage({ content: pair(P.searchResults(), P.widgetArticles()) }),
    }),
    split({
      id: 'magpie',
      eyebrow: '04 / Magpie',
      title: 'Every article makes <em>Magpie smarter</em>',
      lead: "Magpie reads your published articles every 15 minutes. Update a policy, and Magpie's answers change with it. Each reply names the articles it used.",
      ticks: [
        '<b>Only published articles</b>, never drafts',
        '<b>Changed articles</b> are read again on their own',
        '<b>Every reply lists</b> the articles behind it',
        '<b>No article that answers the question?</b> Magpie hands off to your team',
      ],
      link: ['How Magpie learns', '/features/knowledge/'],
      visual: stage({
        variant: 'ink',
        content: pair(V.knowledge(), citedDraft('You can change your billing date once a month from Settings, Billing. The new date starts with your next invoice.', ['Change your billing date'])),
      }),
    }),
    steps({
      eyebrow: 'Self-serve',
      title: 'Customers help themselves, and <em>Magpie fills the gaps</em>',
      items: [
        { title: 'Customers find answers', text: 'Search on your help site, or popular articles in the chat.', visual: P.widgetArticles() },
        { title: 'Magpie cites the article', text: 'The same article answers in the chat, with its source.', visual: canadaDraft, variant: 'warm' },
        { title: 'Gaps go to your team', text: 'No article covers it? Magpie hands off with a note.', visual: V.handoffNote() },
      ],
    }),
    section({
      eyebrow: 'Coming next',
      title: 'What the help center <em>learns next</em>',
      lead: 'These are on the way and turn on for your plan when they ship.',
      inner: `<div class="logo-row" style="justify-content:flex-start">${['Articles suggested from solved chats', 'Knowledge health: questions with no article'].map(name => `<span class="chip soon">${name}<em>Coming</em></span>`).join('')}</div>`,
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'The AI agent that answers from these articles.' },
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: "Every channel in one place, for the questions articles can't answer." },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'Connect Stripe and Linear in one click.' },
      ],
    }),
    faq({
      title: 'Questions about <em>the help center</em>',
      items: [
        ['Can I use my own domain?', "Yes. Point an address like help.yourcompany.com at your help center and it's served there."],
        ['Does Magpie read draft articles?', 'No. Magpie only reads published articles, so you can work on a draft without it reaching customers.'],
        ['Can Magpie learn from things outside the help center?', 'Yes. Add websites and files in Settings, AI agent, Knowledge. See <a href="/features/knowledge/">how Magpie learns</a>.'],
        ['Does the help center cost extra?', "No. It's part of every plan, and part of the open source core if you host it yourself."],
      ],
    }),
    cta({ eyebrow: 'Help center', title: 'Write it once. <em>Let it answer for you.</em>', lead: 'Publish your first articles today, and Magpie starts answering from them within 15 minutes.', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']] }),
  ],
};
