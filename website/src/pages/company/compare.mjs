import { LINKS } from '../../layout.mjs';
import { cta, faq, features, hero } from '../../sections.mjs';
import { hubSections } from './_compare.mjs';

export default {
  path: '/compare/',
  title: 'Compare MagpieReply with other support tools',
  description: 'MagpieReply next to Intercom, Zendesk, Freshdesk, Gorgias, Tidio and Help Scout: what each costs for the same team, and where each one is better.',
  sections: [
    hero({
      title: 'Compare MagpieReply <em>with the tool you use today</em>',
      lead: 'See what each one costs for the same team, what it does well and where we fall short.',
      ctas: [['See the table', '#table'], ['See our pricing', '/pricing/', 'link']],
    }),
    ...hubSections(),
    features({
      title: 'When MagpieReply <em>is the wrong choice</em>',
      lead: "It'll save you a trial if one of these is a must for you.",
      items: [
        { title: 'You change store orders all day', text: "MagpieReply doesn't connect to Shopify or WooCommerce yet, so your team would look up orders in another tab. Gorgias and Tidio both do this today." },
        { title: 'You promise reply times in contracts', text: "We don't have reply deadlines (SLAs) or a portal where customers follow their tickets. Zendesk, Freshdesk and Help Scout do." },
        { title: 'You handle health details', text: "We don't offer HIPAA support, the US health privacy standard, and we list no security certifications yet." },
      ],
    }),
    faq({
      title: 'Questions about <em>these comparisons</em>',
      items: [
        ['Where do the facts come from?', "From each company's own pricing, product and help pages, linked under the table on every page. We haven't run these tools side by side ourselves, so it's worth testing your top two with real questions."],
        ['Why do the AI prices look so different?', 'Each company counts something else. Intercom, Zendesk, Gorgias and Help Scout charge when the AI settles a request. Freshdesk counts each session, settled or not. Tidio counts every conversation, including the ones your team answers. We count the conversations our AI answers. Our guide to <a class="accent" href="/blog/how-to-compare-per-resolution-and-per-conversation-pricing/">per-resolution and per-conversation pricing</a> shows how to put them on one scale.'],
        ['Is MagpieReply always cheaper?', "No. If you're one or two people with little AI use, several of these tools cost less than our $49 plan, and Tidio and Help Scout have free plans. We tend to cost less once the AI answers a few hundred conversations a month or more people join in."],
        ['Can we keep our current tool while we test?', 'Yes, and we suggest it. Connect one channel to MagpieReply in Draft mode, and nothing goes to a customer until your team sends it.'],
      ],
    }),
    cta({ ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']] }),
  ],
};
