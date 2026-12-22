// Screens and small helpers for the pricing and compare pages, built from the shared .ui-* kit.
import { esc, icon, logo } from '../../kit.mjs';
import { card, pill } from '../../visuals.mjs';

// A compare() section whose table keeps a minimum width, so on a phone it scrolls sideways inside its frame
// instead of squeezing every column into a few letters.
export function scrollable(sectionHtml, minWidth) {
  return sectionHtml.replace('<table class="cmp">', `<table class="cmp" style="min-width:${minWidth}px">`);
}

// A brand logo sized to sit inline with text, such as a table heading.
export function brand(name, size = 16) {
  return logo(name).replace('<svg ', `<svg style="display:inline-block;width:${size}px;height:${size}px;vertical-align:-3px;margin-right:6px" `);
}

const meter = (label, used, total) => {
  const percent = Math.min(100, Math.round((used / total) * 100));
  return `<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><span>${label}</span><b>${used.toLocaleString('en-US')} <span class="muted" style="font-weight:400">of ${total.toLocaleString('en-US')}</span></b></div><div class="ui-meter"><i style="width:${percent}%"></i></div></div>`;
};

// Settings, Billing in the app: the plan, seats and AI conversations used this billing period.
export function billing({ plan = 'Growth', interval = 'monthly', renews = 'January 1', seats = [7, 10], ai = [642, 1000] } = {}) {
  const body = `<div class="ui-card-b"><span class="ui-label">Your plan</span><div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><span class="ui-big">${plan}</span>${pill('Current', 'blue')}</div><div class="muted" style="font-size:12.5px;margin-top:6px">${plan}, billed ${interval}. Renews on ${renews}.</div>${meter('Seats', seats[0], seats[1])}${meter('AI conversations', ai[0], ai[1])}</div><div class="ui-quote">Conversations where Magpie sent a reply itself, this billing period. Past your plan's amount, each one costs $0.10.</div><div class="ui-card-b" style="padding-top:0;display:flex;gap:6px"><span class="ui-btn">Invoices and payment</span><span class="ui-btn">Extra seats</span></div>`;
  return card({ title: 'Settings · Billing', iconName: 'card', right: '<span class="ui-label">Stripe</span>', body });
}

// An example month of AI costs, row by row: [title, sub, amount, tone].
export function exampleMonth({ label, rows }) {
  const list = rows.map(([title, sub, amount, tone]) => `<div><div><b>${title}</b><small>${sub}</small></div><span class="r">${pill(amount, tone)}</span></div>`).join('');
  return card({ title: 'Example month', iconName: 'dollar', right: `<span class="ui-label">${esc(label)}</span>`, body: `<div class="ui-lines">${list}</div>` });
}

// One line under a card that says what the other tool's own pages state.
export function theirSide(name, label, text) {
  return `<span style="display:flex;align-items:flex-start;gap:2px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:13.5px;color:var(--text-3)">${brand(name, 14)}<span><b style="color:var(--text-2);font-weight:500">${label}:</b> ${text}</span></span>`;
}

// Knowledge settings with an old help center added as a website while a team moves over.
export function knowledgeMove(site) {
  const rows = [
    ['globe', site, 'Website, up to 50 pages', pill('Read daily', 'green')],
    ['file', 'returns-policy.pdf', 'File, up to 20 MB', pill('Ready', 'green')],
    ['book', 'Help center', 'Rebuild it on your own domain', pill('Optional')],
  ];
  const body = `<div class="ui-lines">${rows.map(([ic, name, sub, tag]) => `<div><span class="ico">${icon(ic)}</span><div><b>${esc(name)}</b><small>${sub}</small></div><span class="r">${tag}</span></div>`).join('')}</div>`;
  return card({ title: 'Settings · AI agent · Knowledge', iconName: 'layers', right: '<span class="ui-btn" style="height:24px">Add</span>', body });
}
