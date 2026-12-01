// The page skeleton for the use case pages: hero, a full-width inbox scene, related pages,
// questions and the closing call to action. The sections in between come from each page.
import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, section, stage, stateTag } from '../../sections.mjs';
import { soonChips } from './_visuals.mjs';

export const RELATED = {
  stores: { href: '/online-stores/', icon: 'store', title: 'Online stores', text: 'Shipping, returns and payment questions, from your own policies.' },
  b2b: { href: '/b2b-software/', icon: 'code', title: 'B2B software', text: 'Docs answers, known bugs from Linear and billing from Stripe.' },
  fintech: { href: '/industries/fintech/', icon: 'bank', title: 'Fintech', text: 'Account and payment questions, answered safely.' },
  travel: { href: '/industries/travel/', icon: 'plane', title: 'Travel and hospitality', text: 'Answers for travelers, in every time zone.' },
  education: { href: '/industries/education/', icon: 'cap', title: 'Education', text: 'Enrollment, billing and how-to, the night before a deadline.' },
  marketplaces: { href: '/industries/marketplaces/', icon: 'cart', title: 'Marketplaces', text: 'Buyers and sellers, each answered from the right content.' },
  wellness: { href: '/industries/wellness/', icon: 'heart', title: 'Health and wellness', text: 'Calm, quick answers for gyms, studios and wellness brands.' },
  magpie: { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'How Magpie answers, checks and hands off.' },
  inbox: { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Every channel in one place for your whole team.' },
  pricing: { href: '/pricing/', icon: 'dollar', title: 'Pricing', text: 'Start free during early access.' },
  integrations: { href: '/integrations/', icon: 'plug', title: 'Apps', text: 'Stripe and Linear today, more on the way.' },
  security: { href: '/security/', icon: 'shield', title: 'Security', text: 'How Magpie keeps each team\'s data apart.' },
};

export const related = keys => links({ title: 'More in <em>MagpieReply</em>', items: keys.map(key => RELATED[key]) });

// Three short captions under a wide screen. items: [[title, text]]
export const captions = (items, cols = 3) => `<div class="grid3 ${cols === 4 ? 'grid4' : ''} rv" style="margin-top:20px">${items.map(([title, text]) => `<div><h4>${title}</h4><p>${text}</p></div>`).join('')}</div>`;

// A wide product screen on a stage, with captions below.
export function scene({ id, eyebrow, title, lead, state, screen, items, cols, variant = 'warm', pad }) {
  return section({ id, eyebrow, title, lead: state ? `${stateTag(state)} ${lead}` : lead, inner: `<div class="rv">${stage({ variant, content: screen, pad })}</div>${items ? captions(items, cols) : ''}` });
}

// Two numbered parts side by side, each with its own screen.
export function twoUp({ eyebrow, title, lead, cards }) {
  return bento({
    eyebrow,
    title,
    lead,
    cards: cards.map(card => ({ span: 3, ...card, visual: stage({ variant: card.variant || '', content: card.screen, pad: 24 }) })),
  });
}

export const comingNext = (names, lead = 'These are on the way and turn on for your plan when they ship.') => section({ eyebrow: 'Coming next', title: 'What comes <em>next</em>', lead, inner: soonChips(names) });

export const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Try the demo', LINKS.DEMO, 'line']];

// The whole page. crumb is the last breadcrumb; pages under /industries/ get the Industries crumb.
export function useCasePage({ path, title, description, crumb, heroCopy, body, relatedKeys, faqTitle, faqItems, close }) {
  const crumbs = path.startsWith('/industries/') ? [['Home', '/'], ['Industries', '/industries/'], [crumb]] : [['Home', '/'], ['Product'], [crumb]];
  return {
    path,
    title,
    description,
    sections: [
      hero({ layout: 'split', crumbs, ctas: CTAS, ...heroCopy }),
      ...body,
      related(relatedKeys),
      faq({ title: faqTitle, items: faqItems }),
      cta({ ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']], ...close }),
    ],
  };
}
