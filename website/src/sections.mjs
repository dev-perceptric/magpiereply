// Section builders. Pages are lists of these (see src/pages/). Each takes plain data and returns HTML.
// Text fields are trusted HTML written in the page files, so they may hold <em> or links.
import { h, icon, logo, mark } from './kit.mjs';
import { LINKS } from './layout.mjs';

const BTN = { dark: 'btn-dark', blue: 'btn-blue', line: 'btn-line', light: 'btn-light', ghost: 'btn-ghost-light' };

// [[label, href, style]] → buttons. Style is dark (default), blue, line, light or ghost.
export const buttons = list => (list && list.length ? `<div class="ctas">${list.map(([label, href, style = 'dark']) => `<a class="btn ${BTN[style]}" href="${href}">${label}</a>`).join('')}</div>` : '');

export const DEFAULT_CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Try the demo', LINKS.DEMO, 'line']];

export const stateTag = state => (state ? `<span class="state ${state}">${{ live: 'Live', beta: 'Early access', soon: 'Coming' }[state]}</span>` : '');

// A soft panel with a product screen, and optional cards pinned over its corners.
// stage({ variant: ''|'blue'|'ink'|'warm'|'photo'|'flat', content, floats: [{ html, pos: 'tr'|'br'|'bl'|'tl' }], photo, alt, pad })
export function stage({ variant = '', content = '', floats = [], photo, alt = '', pad, minHeight, center = true }) {
  const style = [pad != null ? `--pad:${pad}px` : '', minHeight ? `min-height:${minHeight}px` : ''].filter(Boolean).join(';');
  const img = photo ? `<img src="/assets/photos/${photo}.webp" alt="${alt}" loading="lazy">` : '';
  const pins = floats.map(({ html, pos = 'br', style: fstyle = '' }) => `<div class="pin-${pos}" style="z-index:2;${fstyle}">${html}</div>`).join('');
  const inner = floats.length ? `<div class="stack">${center ? `<div style="display:grid;place-items:center">${content}</div>` : content}${pins}</div>` : center ? `<div style="display:grid;place-items:center">${content}</div>` : content;
  return `<div class="stage ${variant}"${style ? ` style="${style}"` : ''}>${img}${inner}</div>`;
}

function head({ eyebrow, title, lead, ctas, center, aside }) {
  if (!title) return '';
  const right = aside || (!center && ctas ? buttons(ctas) : '');
  return `<div class="sec-head ${center ? 'center' : ''} rv"><div>${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${center && ctas ? `<div style="margin-top:28px">${buttons(ctas)}</div>` : ''}</div>${right}</div>`;
}

// Generic section with a heading and any inner HTML.
export function section({ id, cls = '', dark = false, band = false, tight = false, eyebrow, title, lead, ctas, center = false, inner = '' }) {
  const classes = [tight ? 'sec-tight' : 'sec', dark && 'on-dark', band && 'band', cls].filter(Boolean).join(' ');
  return `<section class="${classes}"${id ? ` id="${id}"` : ''}><div class="wrap">${head({ eyebrow, title, lead, ctas, center })}${inner}</div></section>`;
}

// hero({ eyebrow, title, lead, ctas, visual, layout: 'center'|'split'|'left', crumbs: [[label, href]], note: [] })
export function hero({ eyebrow, title, lead, ctas = DEFAULT_CTAS, visual = '', layout = 'center', crumbs, note }) {
  const crumbHtml = crumbs ? `<div class="crumbs">${crumbs.map(([label, href], index) => (index === 0 ? `<a href="${href}">${label}</a>` : href ? `<span><a href="${href}">${label}</a></span>` : `<span>${label}</span>`)).join('')}</div>` : '';
  const noteHtml = note ? `<div class="hero-note">${note.map(text => `<span>${text}</span>`).join('')}</div>` : '';
  const copy = `<div class="hero-copy">${crumbHtml}${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${buttons(ctas)}${noteHtml}</div>`;
  if (layout === 'split') {
    return `<section class="hero"><div class="wrap hero-split"><div class="rv">${copy}</div><div class="hero-visual rv">${visual}</div></div></section>`;
  }
  return `<section class="hero ${layout === 'center' ? 'hero-center' : ''}"><div class="wrap"><div class="rv">${copy}</div>${visual ? `<div class="hero-visual rv">${visual}</div>` : ''}</div></section>`;
}

// logos({ text, items: [{ logo: 'whatsapp', name: 'WhatsApp', soon }] | [{ icon: 'chat', name }] })
export function logos({ text, items }) {
  const chips = items.map(item => `<span class="chip ${item.soon ? 'soon' : ''}">${item.logo ? logo(item.logo, item.soon ? '#9aa0ab' : undefined) : `<span style="color:#0b8168;display:contents">${icon(item.icon)}</span>`}${item.name}${item.soon ? '<em>Soon</em>' : ''}</span>`).join('');
  return `<section class="logos"><div class="wrap rv">${text ? `<p>${text}</p>` : ''}<div class="logo-row">${chips}</div></div></section>`;
}

// split({ id, eyebrow, title, lead, ticks: ['<b>Bold</b> rest'], ctas, visual, flip, state })
export function split({ id, eyebrow, title, lead, ticks = [], ctas, visual, flip = false, state, link }) {
  const copy = `<div class="split-copy rv">${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}${state ? `<div style="margin-top:14px">${stateTag(state)}</div>` : ''}<h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${ticks.length ? `<ul class="ticks">${ticks.map(tick => `<li><span>${tick}</span></li>`).join('')}</ul>` : ''}${buttons(ctas)}${link ? `<p style="margin-top:22px"><a class="textlink" href="${link[1]}">${link[0]}</a></p>` : ''}</div>`;
  return `<section class="sec"${id ? ` id="${id}"` : ''}><div class="wrap split ${flip ? 'flip' : ''}">${copy}<div class="rv">${visual}</div></div></section>`;
}

// bento({ eyebrow, title, lead, cards: [{ span: 2|3|4|6, title, text, state, visual, dark, wide, href }] })
export function bento({ id, eyebrow, title, lead, ctas, cards, dark = false }) {
  const html = cards.map(c => {
    const copy = `<div class="card-copy">${stateTag(c.state)}<h3>${c.title}</h3>${c.text ? `<p>${c.text}</p>` : ''}${c.href ? `<p style="margin-top:14px"><a class="textlink" href="${c.href}">${c.linkText || 'Learn more'}</a></p>` : ''}</div>`;
    return `<div class="card span-${c.span || 3} ${c.wide ? 'wide' : ''} ${c.dark ? 'dark' : ''} rv">${copy}${c.visual ? `<div class="card-vis">${c.visual}</div>` : ''}</div>`;
  }).join('');
  return section({ id, eyebrow, title, lead, ctas, dark, inner: `<div class="bento">${html}</div>` });
}

// features({ eyebrow, title, lead, items: [{ icon, title, text, state }], cols: 2|3|4, dark })
export function features({ id, eyebrow, title, lead, items, cols = 3, dark = false, center = false }) {
  const grid = `<div class="grid3 ${cols === 4 ? 'grid4' : cols === 2 ? 'grid2' : ''} rv">${items.map(item => `<div>${item.icon ? `<span class="ic">${icon(item.icon)}</span>` : ''}<h4>${item.title}</h4><p>${item.text}</p>${stateTag(item.state)}</div>`).join('')}</div>`;
  return section({ id, eyebrow, title, lead, dark, center, inner: grid });
}

// steps({ eyebrow, title, lead, cols: 2|3, items: [{ title, text, visual, variant }] })
export function steps({ id, eyebrow, title, lead, ctas, items, cols = 3 }) {
  const html = items.map(item => `<div class="step rv"><div class="stage ${item.variant || ''}">${item.visual}</div><div class="step-copy"><h4>${item.title}</h4><p>${item.text}</p></div></div>`).join('');
  return section({ id, eyebrow, title, lead, ctas, inner: `<div class="steps ${cols === 2 ? 'two' : ''}">${html}</div>` });
}

// stats({ eyebrow, title, items: [['39 of 40', 'trial questions answered right']], note, dark })
export function stats({ eyebrow, title, lead, items, note, dark = false }) {
  const inner = `<div class="stats rv">${items.map(([value, label]) => `<div><b>${value}</b><span>${label}</span></div>`).join('')}</div>${note ? `<p class="stats-note">${note}</p>` : ''}`;
  return section({ eyebrow, title, lead, dark, inner, tight: !title });
}

// photoBand({ photo, alt, eyebrow, title, lead, ctas, floats, flip })
export function photoBand({ photo, alt, eyebrow, title, lead, ctas, floats = [] }) {
  const copy = `<div class="pb-copy">${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${buttons(ctas)}</div>`;
  const pins = floats.map(({ html, style }) => `<div class="float" style="${style}">${html}</div>`).join('');
  return `<section class="sec"><div class="wrap"><div class="photo-band rv">${copy}<div class="stage photo"><img src="/assets/photos/${photo}.webp" alt="${alt}" loading="lazy">${pins}</div></div></div></section>`;
}

// compare({ eyebrow, title, lead, head: ['', 'Them', 'MagpieReply'], us: 2, rows: [['Price', 'Per answer', 'Flat'] | { group: 'AI agent' }] })
export function compare({ id, eyebrow, title, lead, head, rows, us = head.length - 1, cls = '' }) {
  const cell = (value, index, tag) => {
    const cls2 = [index === us ? 'us' : '', value === '✓' ? 'yes' : value === '–' ? 'no' : ''].filter(Boolean).join(' ');
    return `<${tag}${cls2 ? ` class="${cls2}"` : ''}>${value}</${tag}>`;
  };
  const thead = `<thead><tr>${head.map((value, index) => cell(value, index, 'th')).join('')}</tr></thead>`;
  const tbody = `<tbody>${rows.map(row => (row.group ? `<tr class="grp"><td colspan="${head.length}">${row.group}</td></tr>` : `<tr>${row.map((value, index) => cell(value, index, 'td')).join('')}</tr>`)).join('')}</tbody>`;
  return section({ id, eyebrow, title, lead, cls, inner: `<div class="tw rv"><table class="cmp">${thead}${tbody}</table></div>` });
}

// faq({ title, lead, items: [['Question?', 'Answer HTML']] })
export function faq({ id = 'faq', title = 'Questions', lead = 'Something else? Write to <a href="mailto:hello@magpiereply.com" style="text-decoration:underline">hello@magpiereply.com</a>.', items }) {
  const list = items.map(([question, answer], index) => `<details${index === 0 ? ' open' : ''}><summary>${question}</summary><div>${answer}</div></details>`).join('');
  return `<section class="sec" id="${id}"><div class="wrap faq"><div class="rv"><h2>${title}</h2><p class="lead">${lead}</p></div><div class="faq-list rv">${list}</div></div></section>`;
}

// cta({ eyebrow, title, lead, ctas, photo })
export function cta({ eyebrow = 'Get started', title = 'Let Magpie take the <em>first reply</em>', lead = 'Connect your channels, point Magpie at your help center and watch the drafts come in.', ctas = [['Get started', LINKS.SIGNUP, 'light'], ['Book a demo', LINKS.CONTACT, 'ghost']], photo = 'agent-smile' } = {}) {
  return `<section class="sec"><div class="wrap"><div class="cta-block rv"><img src="/assets/photos/${photo}.webp" alt="" loading="lazy"><span class="eyebrow">${eyebrow}</span><h2>${title}</h2><p class="lead">${lead}</p>${buttons(ctas)}</div></div></section>`;
}

// links({ eyebrow, title, items: [{ href, icon, title, text, cta }] })
export function links({ eyebrow, title, lead, items }) {
  const html = items.map(item => `<a class="link-card rv" href="${item.href}">${item.icon ? `<span class="ic">${icon(item.icon)}</span>` : ''}<h4>${item.title}</h4><p>${item.text}</p><span class="textlink">${item.cta || 'Learn more'}</span></a>`).join('');
  return section({ eyebrow, title, lead, inner: `<div class="links">${html}</div>` });
}

// prose({ title, updated, html })
export function prose({ title, updated, html: body }) {
  return `<section class="hero"><div class="wrap"><div class="hero-copy"><h1 style="font-size:clamp(40px,5vw,64px)">${title}</h1>${updated ? `<p class="prose updated" style="margin-top:18px">${updated}</p>` : ''}</div></div></section><section class="sec" style="padding-top:48px"><div class="wrap"><div class="prose">${body}</div></div></section>`;
}

// Two screens stacked with an offset (pair), or side by side with the second overlapping (duo).
export const pair = (first, second) => `<div class="pair"><div>${first}</div><div>${second}</div></div>`;
export const duo = (first, second) => `<div class="duo"><div>${first}</div><div>${second}</div></div>`;

export const raw = html => html;
export { h };

// ---------- blocks for the homepage layout (also fine on other pages) ----------

// statement({ icon, text, sub, ctas }): one big centered line, in place of a quote.
export function statement({ icon: iconName = 'shield', text, sub, ctas }) {
  return `<section class="statement"><div class="wrap rv"><span class="mark-ic">${icon(iconName)}</span><p class="big">${text}</p>${sub ? `<p class="sub">${sub}</p>` : ''}${buttons(ctas)}</div></section>`;
}

// tiles({ eyebrow, title, lead, items: [{ logo | icon, name, soon }], link: [label, href] })
export function tiles({ id, eyebrow, title, lead, items, link }) {
  const html = items.map(item => `<div class="tile">${item.logo ? logo(item.logo) : `<span class="ic">${icon(item.icon)}</span>`}${item.name}${item.soon ? '<em>Coming</em>' : ''}</div>`).join('');
  const foot = link ? `<div class="tiles-foot"><a class="textlink" href="${link[1]}">${link[0]}</a></div>` : '';
  return section({ id, eyebrow, title, lead, center: true, inner: `<div class="tiles rv">${html}</div>${foot}` });
}

// qcards({ eyebrow, title, items: [{ icon, title, text, name, role, href }], ctas })
export function qcards({ eyebrow, title, lead, items, ctas }) {
  const html = items.map(item => `<a class="qcard rv" href="${item.href}"><span class="q">${icon(item.icon)}</span><h3>${item.title}</h3><p>${item.text}</p><div class="foot"><div><b>${item.name}</b><span>${item.role}</span></div>${icon('arrow')}</div></a>`).join('');
  return section({ eyebrow, title, lead, center: true, inner: `<div class="qcards">${html}</div>${buttons(ctas)}` });
}

// vs({ eyebrow, title, lead, them: 'Other helpdesks', rows: [[label, them, us]] })
export function vs({ id, eyebrow, title, lead, them = 'Other helpdesks', rows }) {
  const list = index => rows.map(row => `<dt>${row[0]}</dt><dd>${row[index]}</dd>`).join('');
  const inner = `<div class="vs rv"><div class="vs-card"><h3>${them}</h3><dl>${list(1)}</dl></div><div class="vs-card ours"><h3>${mark()}MagpieReply</h3><dl>${list(2)}</dl></div></div>`;
  return section({ id, eyebrow, title, lead, center: true, inner });
}

// rows({ eyebrow, title, lead, items: [{ title, text, visual }] }): wide cards, visual and text alternating.
export function rows({ id, eyebrow, title, lead, ctas, items }) {
  const html = items.map((item, index) => `<div class="row-card rv ${index % 2 ? 'flip' : ''}"><div class="rc-vis">${item.visual}</div><div class="rc-copy"><span class="rc-num">Step ${index + 1}</span><h3>${item.title}</h3><p>${item.text}</p></div></div>`).join('');
  return section({ id, eyebrow, title, lead, ctas, center: true, inner: `<div class="rows">${html}</div>` });
}

// dotsBand({ title, lead, ctas }): a centered heading over a field of dots.
export function dotsBand({ eyebrow, title, lead, ctas }) {
  return `<section class="dots-band"><div class="wrap rv">${eyebrow ? `<span class="eyebrow both">${eyebrow}</span>` : ''}<h2 style="margin-top:16px">${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${buttons(ctas)}</div></section>`;
}
