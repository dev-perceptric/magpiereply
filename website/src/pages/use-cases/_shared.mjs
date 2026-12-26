// The page skeleton for every industry and use case page: what Magpie does, who handles what, how a question is
// answered, then the page's own sections, the tools, the apps, questions and the closing call to action.
import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, ruled, section, split, stage, stateTag } from '../../sections.mjs';
import { appFlows, flow } from '../../flow.mjs';
import { appMap, chatDemo, duties, jobs, toolkit } from './_sections.mjs';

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

const PROMISES = ['Answers day and night', 'Uses your own content', 'Passes chats to your team'];
const CTAS = [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']];

// The question people ask before they buy, book or sign up: the buying side of every industry page.
export const beforeTheyBuy = ({ link = ['Magpie for sales', '/use-cases/sales/'], ...rest }) => split({ flip: true, link, ...rest });

// The whole page. crumb is the last breadcrumb, after Use cases or Industries. body holds the sections only this page has.
export function useCasePage({ path, title, description, crumb, heroCopy, tone, brand, chats, jobsTitle, jobs: items, answers, team, stories, body, faqTitle, faqItems, close }) {
  const parent = path.startsWith('/use-cases/') ? ['Use cases'] : ['Industries', '/industries/'];
  const crumbs = [['Home', '/'], parent, [crumb]];
  return {
    path,
    title,
    description,
    sections: [
      hero({ layout: 'split', crumbs, ctas: CTAS, note: PROMISES, visual: stage({ tone, pad: 28, content: chatDemo({ brand, chats }) }), ...heroCopy }),
      jobs({ title: jobsTitle, items }),
      duties({ answers, team }),
      flow({ stories }),
      ...body,
      appMap(),
      appFlows(),
      toolkit(),
      faq({ title: faqTitle, items: faqItems }),
      cta({ ctas: CTAS, ...close }),
    ],
  };
}
