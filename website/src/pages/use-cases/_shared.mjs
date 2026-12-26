// The page skeleton for the use case pages: hero, a full-width inbox scene, related pages,
// questions and the closing call to action. The sections in between come from each page.
import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, ruled, section, soonChips, split, stage, stateTag } from '../../sections.mjs';

export const RELATED = {
  sales: { href: '/use-cases/sales/', icon: 'tag', title: 'Sales', text: 'Answer buyers while they decide, and pass on the ready ones.' },
  support: { href: '/use-cases/support/', icon: 'hand', title: 'Support', text: 'Clear the everyday questions and keep people for the hard ones.' },
  success: { href: '/use-cases/customer-success/', icon: 'star', title: 'Customer success', text: 'Help new customers get past the first hard part.' },
  stores: { href: '/online-stores/', icon: 'store', title: 'Online stores', text: 'Shipping, returns and payment questions, from your own policies.' },
  b2b: { href: '/b2b-software/', icon: 'code', title: 'B2B software', text: 'Docs answers, known bugs from Linear and billing from Stripe.' },
  fintech: { href: '/industries/fintech/', icon: 'bank', title: 'Fintech', text: 'Account and payment questions, answered safely.' },
  travel: { href: '/industries/travel/', icon: 'plane', title: 'Travel and hospitality', text: 'Answers for travelers, in every time zone.' },
  education: { href: '/industries/education/', icon: 'cap', title: 'Education', text: 'Enrollment, billing and how-to, the night before a deadline.' },
  marketplaces: { href: '/industries/marketplaces/', icon: 'cart', title: 'Marketplaces', text: 'Buyers and sellers, each answered from the right content.' },
  wellness: { href: '/industries/wellness/', icon: 'heart', title: 'Health and wellness', text: 'Calm, quick answers for gyms, studios and wellness brands.' },
  home: { href: '/industries/home-services/', icon: 'wrench', title: 'Home services', text: 'Quick answers while you work, and job details ready for you.' },
  telecom: { href: '/industries/telecom/', icon: 'wifi', title: 'Internet and phone', text: 'Plans, router fixes and bills, one step at a time.' },
  magpie: { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'How Magpie answers, checks and hands off.' },
  inbox: { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Every channel in one place for your whole team.' },
  pricing: { href: '/pricing/', icon: 'dollar', title: 'Pricing', text: 'Start free during early access.' },
  integrations: { href: '/integrations/', icon: 'plug', title: 'Apps', text: 'Stripe and Linear today, more on the way.' },
  security: { href: '/security/', icon: 'shield', title: 'Security', text: 'How Magpie keeps each team\'s data apart.' },
};

export const related = keys => links({ title: 'More in <em>MagpieReply</em>', items: keys.map(key => RELATED[key]) });

// Three short captions under a wide screen. items: [[title, text]]
export const captions = (items, cols = 3) => ruled(items.map(([title, text]) => `<h3>${title}</h3><p class="sub">${text}</p>`), cols, 'captions');

// A wide product screen on a stage, with captions below.
export function scene({ id, title, lead, state, screen, items, cols, tone = 'mint', pad }) {
  return section({ id, title, lead: state ? `${stateTag(state)} ${lead}` : lead, inner: `<div class="rv">${stage({ tone, content: screen, pad })}</div>${items ? captions(items, cols) : ''}` });
}

// Two numbered parts side by side, each with its own screen.
export function twoUp({ title, lead, cards }) {
  return bento({
    title,
    lead,
    cards: cards.map(card => ({ span: 3, ...card, visual: stage({ content: card.screen, pad: 24 }) })),
  });
}

export const comingNext = (names, lead = 'These are on the way and turn on for your plan when they ship.') => section({ title: 'What comes <em>next</em>', lead, inner: soonChips(names) });

export const CTAS = [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']];

// The question people ask before they buy, book or sign up: the buying side of every industry page.
export const beforeTheyBuy = ({ link = ['Magpie for sales', '/use-cases/sales/'], ...rest }) => split({ flip: true, link, ...rest });

// The whole page. crumb is the last breadcrumb, after Use cases or Industries.
export function useCasePage({ path, title, description, crumb, heroCopy, body, relatedKeys, faqTitle, faqItems, close }) {
  const parent = path.startsWith('/use-cases/') ? ['Use cases'] : ['Industries', '/industries/'];
  const crumbs = [['Home', '/'], parent, [crumb]];
  return {
    path,
    title,
    description,
    sections: [
      hero({ layout: 'split', crumbs, ctas: CTAS, ...heroCopy }),
      ...body,
      related(relatedKeys),
      faq({ title: faqTitle, items: faqItems }),
      cta({ ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']], ...close }),
    ],
  };
}
