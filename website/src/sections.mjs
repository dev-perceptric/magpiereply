// Section builders. Pages are lists of these (see src/pages/). Each takes plain data and returns HTML.
// Text fields are trusted HTML written in the page files, so they may hold <em> or links.
// Rows, frames, heads and splits are the homepage's own layout (assets/base.css).
import { figure, icon, logo, tile } from './kit.mjs';
import { LINKS } from './layout.mjs';

// [[label, href, 'link'?]] → a green button, or an outlined one when the third value is 'link'.
export const buttons = list => (list && list.length ? `<div class="actions">${list.map(([label, href, style]) => `<a class="${style === 'link' ? 'link' : 'btn'}" href="${href}">${label}</a>`).join('')}</div>` : '');

export const DEFAULT_CTAS = [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']];

export const stateTag = state => (state ? `<span class="state ${state}">${{ live: 'Live', beta: 'Early access', soon: 'Coming' }[state]}</span>` : '');

const FEATHERS = '<canvas data-f="light" aria-hidden="true"></canvas>';
const PANEL_FEATHERS = '<canvas data-f="panel" aria-hidden="true"></canvas>';

// The panel a product screen sits on. tone is a pale tint:
// '' (light gray), 'mint', 'feathers' (mint with drawn feathers), 'gray', 'blue', 'lilac' or 'sky'.
export function stage({ tone = '', content = '', pad }) {
  return `<div class="stage${tone ? ` t-${tone}` : ''}"${pad == null ? '' : ` style="--pad:${pad}px"`}>${tone === 'feathers' ? PANEL_FEATHERS : ''}<div class="screen">${content}</div></div>`;
}

// The heading in the middle with its short text under it, as on the homepage.
function head({ title, lead, ctas }) {
  if (!title) return '';
  const side = [lead ? `<p class="sub">${lead}</p>` : '', buttons(ctas)].join('');
  return `<div class="head"><h2>${title}</h2>${side ? `<div>${side}</div>` : ''}</div>`;
}

// Generic section with a heading and any inner HTML.
export function section({ id, cls = '', title, lead, ctas, inner = '' }) {
  return `<section class="row${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}><div class="frame">${head({ title, lead, ctas })}${inner}</div></section>`;
}

// hero({ title, lead, ctas, visual, state, layout: 'center'|'split', crumbs: [[label, href]], note: [] })
export function hero({ title, lead, ctas = DEFAULT_CTAS, visual = '', state, layout = 'center', crumbs, note }) {
  const trail = crumbs ? crumbs.map(([label, href]) => (href ? `<a href="${href}">${label}</a>` : `<span>${label}</span>`)).join('') : '';
  const top = trail || state ? `<div class="crumbs mono fade">${trail}${stateTag(state)}</div>` : '';
  const facts = note ? `<ul class="facts fade" style="--d:320ms">${note.map(text => `<li>${text}</li>`).join('')}</ul>` : '';
  const copy = `${top}<h1><span class="up"><span>${title}</span></span></h1>${lead ? `<p class="lead fade" style="--d:160ms">${lead}</p>` : ''}${ctas.length ? `<div class="fade" style="--d:240ms">${buttons(ctas)}</div>` : ''}${facts}`;
  if (layout === 'split') {
    return `<section class="row"><div class="frame split opening"><div class="copy">${copy}</div><div class="rv">${visual}</div></div></section>`;
  }
  return `<section class="hero">${FEATHERS}<div class="copy">${copy}</div></section>${visual ? `<section class="row"><div class="frame"><div class="rv">${visual}</div></div></section>` : ''}`;
}

// logos({ text, items: [{ logo: 'whatsapp', name: 'WhatsApp', soon }] | [{ icon: 'chat', name }] })
export function logos({ text, items }) {
  const list = items.map(item => `<span>${item.logo ? logo(item.logo) : icon(item.icon)}${item.name}${item.soon ? ' <small>Coming</small>' : ''}</span>`).join('');
  return `<section class="row"><div class="frame apps"><span class="mono">${text}</span>${list}</div></section>`;
}

// split({ id, title, lead, ticks: ['<b>Bold</b> rest'], ctas, visual, flip, state, link: [label, href] })
export function split({ id, title, lead, ticks = [], ctas, visual, flip = false, state, link }) {
  const list = ticks.length ? `<ul class="ticks">${ticks.map(tick => `<li><span>${tick}</span></li>`).join('')}</ul>` : '';
  const copy = `<div class="copy">${stateTag(state)}<h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${list}${buttons(ctas)}${link ? `<p><a class="link" href="${link[1]}">${link[0]}</a></p>` : ''}</div>`;
  return `<section class="row"${id ? ` id="${id}"` : ''}><div class="frame split${flip ? ' flip' : ''}">${copy}<div class="rv">${visual}</div></div></section>`;
}

// bento({ title, lead, cards: [{ span: 2|3|4|6, title, text, state, visual, tone, wide, href }] })
export function bento({ id, title, lead, ctas, cards }) {
  const html = cards.map(card => {
    const more = card.href ? `<p><a class="link" href="${card.href}">${card.linkText || 'Learn more'}</a></p>` : '';
    const copy = `<div class="card-copy">${stateTag(card.state)}<h3>${card.title}</h3>${card.text ? `<p>${card.text}</p>` : ''}${more}</div>`;
    const classes = ['card', `span-${card.span || 3}`, card.wide && 'wide', card.tone && `t-${card.tone}`, 'rv'].filter(Boolean).join(' ');
    return `<div class="${classes}">${copy}${card.visual ? `<div class="card-vis">${card.visual}</div>` : ''}</div>`;
  }).join('');
  return section({ id, title, lead, ctas, inner: `<div class="bento">${html}</div>` });
}

// Cells joined by thin lines that reach the edges of the frame. cells: ['<h3>…</h3>…']
export const ruled = (cells, cols = 3, cls = '') => `<div class="ruled${cls ? ` ${cls}` : ''}" style="--cols:${cols}">${cells.map(cell => `<div>${cell}</div>`).join('')}</div>`;

// features({ title, lead, items: [{ icon, title, text, state }], cols: 2|3|4 })
export function features({ id, title, lead, items, cols = 3 }) {
  const cells = items.map(item => `${item.icon ? tile(item.icon) : ''}<h3>${item.title}</h3><p class="sub">${item.text}</p>${stateTag(item.state)}`);
  return section({ id, title, lead, inner: ruled(cells, cols) });
}

// steps({ title, lead, cols: 2|3, items: [{ title, text, visual }] }): each step is a little greener than the one before.
export function steps({ id, title, lead, ctas, items, cols = 3 }) {
  const html = items.map((item, index) => `<article class="s${index + 1} rv" style="--d:${index * 110}ms"><div class="screen">${item.visual}</div><div><h3>${item.title}</h3><p>${item.text}</p></div></article>`).join('');
  return section({ id, title, lead, ctas, inner: `<div class="steps" style="--cols:${cols}">${html}</div>` });
}

// stats({ title, items: [['39 of 40', 'trial questions answered right']], note })
export function stats({ title, lead, items, note }) {
  const cells = items.map(([value, label]) => `<b class="big">${value}</b><p class="sub">${label}</p>`);
  return section({ title, lead, cls: 'numbers', inner: `${ruled(cells, items.length)}${note ? `<p class="small note">${note}</p>` : ''}` });
}

// photoBand({ photo, alt, title, lead, ctas, screen }): a photo with the words on a white card, and an optional product screen.
export function photoBand({ photo, alt, title, lead, ctas, screen = '' }) {
  return `<section class="row"><div class="frame"><div class="photo rv"><img src="/assets/photos/${photo}.webp" alt="${alt}" loading="lazy"><div class="copy"><h2>${title}</h2>${lead ? `<p class="sub">${lead}</p>` : ''}${buttons(ctas)}</div>${screen ? `<div class="screen">${screen}</div>` : ''}</div></div></section>`;
}

// compare({ title, lead, head: ['', 'Them', 'MagpieReply'], us: 2, rows: [['Price', 'Per answer', 'Flat'] | { group: 'AI agent' }] })
export function compare({ id, title, lead, head: columns, rows, us = columns.length - 1 }) {
  const cell = (value, index, tag) => {
    const classes = [index === us ? 'us' : '', value === '✓' ? 'yes' : value === '–' ? 'no' : ''].filter(Boolean).join(' ');
    return `<${tag}${classes ? ` class="${classes}"` : ''}>${value}</${tag}>`;
  };
  const thead = `<thead><tr>${columns.map((value, index) => cell(value, index, 'th')).join('')}</tr></thead>`;
  const tbody = `<tbody>${rows.map(row => (row.group ? `<tr class="grp"><td colspan="${columns.length}">${row.group}</td></tr>` : `<tr>${row.map((value, index) => cell(value, index, 'td')).join('')}</tr>`)).join('')}</tbody>`;
  return section({ id, title, lead, inner: `<div class="tw"><table class="cmp">${thead}${tbody}</table></div>` });
}

// The questions, next to a photo that stays in view.
export const questionList = list => `<div class="faqs"><div><img src="/assets/photos/small/agent-smile.webp" alt="A smiling woman at her desk with a laptop" width="640" height="780" loading="lazy"></div><div class="faq">${list}</div></div>`;

// faq({ title, lead, items: [['Question?', 'Answer HTML']] })
export function faq({ id = 'faq', title = 'Questions', lead = `Something else? Write to <a class="accent" href="${LINKS.CONTACT}">hello@magpiereply.com</a>.`, items }) {
  const list = items.map(([question, answer], index) => `<details${index === 0 ? ' open' : ''}><summary>${question}</summary><p>${answer}</p></details>`).join('');
  return section({ id, title, lead, inner: questionList(list) });
}

// What happens after signing up, under the closing buttons.
const FIRST_STEPS = [
  ['globe', 'Add your website', 'Magpie reads your pages and help articles, and drafts its own setup.'],
  ['chat', 'Test its answers', 'Ask the questions your customers ask, and correct anything that looks wrong.'],
  ['play', 'Turn it on', 'Start with one channel in Draft mode, where your team approves each reply.'],
];

// cta({ title, lead, ctas, small, steps }): the closing call to action on a mint panel. steps: [[icon, title, text]], or [] for none.
export function cta({ title = 'Try Magpie <em>with your own content</em>', lead = "Add your website, ask Magpie a few of your customers' questions, and see how it answers.", ctas = [['Get started', LINKS.SIGNUP], ['Book a demo', LINKS.CONTACT, 'link']], small = 'Magpie is free during early access.', steps: first = FIRST_STEPS } = {}) {
  const list = first.map(([name, heading, text], index) => `<li>${tile(name)}<div><b>${index + 1}. ${heading}</b><p>${text}</p></div></li>`).join('');
  return `<section class="row ending"><div class="frame"><div class="end-card"><canvas data-f="closing" aria-hidden="true"></canvas><div class="end-copy">${figure('shops')}<h2 class="giant">${title}</h2><p class="lead">${lead}</p>${buttons(ctas)}<p class="small">${small}</p></div>${list ? `<ol class="end-steps">${list}</ol>` : ''}</div></div></section>`;
}

// links({ title, items: [{ href, icon, title, text, cta }] })
export function links({ title, lead, items }) {
  const html = items.map(item => `<a href="${item.href}">${item.icon ? tile(item.icon) : ''}<h3>${item.title}</h3><p class="sub">${item.text}</p><span class="link">${item.cta || 'Learn more'}</span></a>`).join('');
  return section({ title, lead, inner: `<div class="ruled" style="--cols:3">${html}</div>` });
}

// Names of things on the way, each marked Coming.
export const soonChips = names => `<div class="soon-chips">${names.map(name => `<span>${name}<small>Coming</small></span>`).join('')}</div>`;

// prose({ title, updated, html })
export function prose({ title, updated, html: body }) {
  return `<section class="row"><div class="frame prose"><h1>${title}</h1>${updated ? `<p class="mono">${updated}</p>` : ''}${body}</div></section>`;
}

// Two screens stacked with an offset (pair), or side by side with the second overlapping (duo).
export const pair = (first, second) => `<div class="pair"><div>${first}</div><div>${second}</div></div>`;
export const duo = (first, second) => `<div class="duo"><div>${first}</div><div>${second}</div></div>`;
