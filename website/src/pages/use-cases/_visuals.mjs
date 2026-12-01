// Product screens for the use case pages: the same .ui-* kit as src/visuals.mjs, with each
// industry's own conversations, contacts and help content filled in.
import { esc, icon } from '../../kit.mjs';
import * as V from '../../visuals.mjs';

// A card number as the inbox shows it after masking.
export const maskedCard = last4 => `<span class="mask">•••• ${last4}</span>`;

// The customer's own phone: the business in the header, the customer's messages on the right.
// messages: [['me' | 'them', html, time]]
export function phoneChat({ kind = 'whatsapp', name, handle, color = '#0b7285', status, messages, width }) {
  const top = {
    whatsapp: `<div class="ui-phone-top">${V.avatar(name, { color, size: 'sm' })}<div><b>${esc(name)}</b><small>${status || 'online'}</small></div></div>`,
    instagram: `<div class="ui-phone-top ig">${V.avatar(name, { color, size: 'sm' })}<div><b>${esc(handle || name)}</b><small>${status || 'Active now'}</small></div></div>`,
    sms: `<div class="ui-phone-top sms" style="justify-content:center;flex-direction:column;gap:2px">${V.avatar(name, { color, size: 'sm' })}<b>${esc(name)}</b></div>`,
  }[kind];
  const bubble = { whatsapp: '', instagram: 'ig', sms: 'sms' }[kind];
  const bubbles = messages.map(([who, text, time]) => `<div class="ui-bub ${bubble} ${who === 'me' ? 'me' : ''}">${text}${time && kind === 'whatsapp' ? `<small>${time}</small>` : ''}</div>`).join('');
  const input = `<div style="margin:0 8px 10px;padding:8px 12px;border-radius:999px;background:#fff;font-size:11.5px;color:#8a8f98;box-shadow:0 1px 1px rgba(0,0,0,.06)">${kind === 'instagram' ? 'Message...' : 'Message'}</div>`;
  const bg = kind === 'whatsapp' ? '#efeae2' : '#fff';
  return `<div class="ui ui-phone"${width ? ` style="width:${width}px"` : ''}><div class="ui-phone-in" style="background:${bg}">${top}<div class="ui-phone-msgs">${bubbles}</div>${input}</div></div>`;
}

// The website or in-app chat as the customer sees it.
// messages: [['c', html] for the customer, ['m', html, meta] for the business]
export function chatWidget({ title, sub = 'Magpie answers right away', color = '#0b1220', messages, width }) {
  const list = messages.map(([who, text, meta]) => (who === 'c' ? V.msgOut(text) : V.msgIn(text, meta))).join('');
  return `<div class="ui ui-widget"${width ? ` style="width:${width}px"` : ''}><div class="ui-widget-h">${V.avatar(title, { color })}<div><b>${esc(title)}</b><small>${sub}</small></div></div><div class="ui-widget-b" style="min-height:0">${list}</div><div class="ui-widget-f">Write a message...</div></div>`;
}

// A conversation list on its own card. rows use the convRow shape from src/visuals.mjs.
export function inboxCard({ title = 'All open', rows, active = 0, right }) {
  const list = rows.map((row, index) => V.convRow({ ...row, on: index === active })).join('');
  return V.card({ title, iconName: 'inbox', right: right || '<span class="ui-label">Today</span>', body: `<div>${list}</div>`, cls: 'wide' });
}

// The inbox with a thread open, and optionally Magpie's side panel.
export function inboxScene({ rows, active = 0, listTitle = 'All open', thread, side, minHeight = 500 }) {
  const cols = [V.inboxList(rows, { active, title: listTitle }), V.thread(thread)];
  if (side) cols.push(sidePanel(side));
  return V.app({ cols, layout: side ? 'three' : '', minHeight });
}

// Magpie's column beside a conversation. cards are .ui-card HTML strings.
export function sidePanel({ title = 'Magpie', right = V.pill('Draft mode', 'blue'), cards }) {
  const full = cards.map(cardHtml => cardHtml.replace('ui ui-card', 'ui ui-card full')).join('');
  return `<div class="ui-col" style="background:#fbfbf9"><div class="ui-colhead"><b>${title}</b>${right}</div><div style="padding:12px;display:grid;gap:12px;align-content:start">${full}</div></div>`;
}

// A single conversation in the app frame, without the list.
export function threadWindow({ thread, minHeight = 1 }) {
  return V.app({ layout: 'two', minHeight, cols: [V.thread(thread)] });
}

// Contact profile with the team's own fields. kv: [[label, value]], history: [[channel, text, when]]
export function contactCard({ name, color, ch, sub, tag, kv = [], history = [], title = 'Contact' }) {
  const head = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center">${V.avatar(name, { color, size: 'lg', ch })}<div style="min-width:0"><b style="font-size:15px">${esc(name)}</b><div class="muted" style="font-size:12px">${sub}</div></div></div>`;
  const fields = kv.length ? `<div class="ui-card-b" style="padding-top:0"><div class="ui-kv">${kv.map(([label, value]) => `<span>${label}</span><b>${value}</b>`).join('')}</div></div>` : '';
  const past = history.length ? `<div class="ui-lines">${history.map(([channel, text, when]) => `<div><span class="ico">${V.channelMark(channel)}</span><span>${text}</span><span class="r muted">${when}</span></div>`).join('')}</div>` : '';
  return V.card({ title, iconName: 'user', right: tag || '', body: head + fields + past });
}

// What the customer wrote next to what the AI reads.
export function redactCard({ wrote, sees, title = 'Private data hidden', right = V.pill('Before the AI', 'blue') }) {
  const body = `<div class="ui-redact"><span class="ui-label" style="display:block;margin-bottom:6px">What the customer wrote</span>${wrote}<span class="ui-label" style="display:block;margin:12px 0 6px">What Claude sees</span>${sees}</div>`;
  return V.card({ title, iconName: 'eyeoff', right, body });
}

// A list of checks with a pill on each. rows: [[label, pillText, tone]]
export function checksCard({ title, iconName = 'shield', right = '', intro = '', rows, quote }) {
  const lines = rows.map(([label, value, tone]) => `<div><span>${label}</span><span class="r">${V.pill(value, tone)}</span></div>`).join('');
  return V.card({ title, iconName, right, body: `${intro ? `<div class="ui-card-b" style="font-size:12.5px;padding-bottom:4px">${intro}</div>` : ''}<div class="ui-lines">${lines}</div>${quote ? `<div class="ui-quote" style="margin-top:4px">${quote}</div>` : ''}` });
}

// A message Magpie refused to act on.
export function screenedCard({ said, rows, title = 'Message screened' }) {
  const lines = rows.map(([ic, label, value, tone]) => `<div>${icon(ic, 16)}<span>${label}</span><span class="r">${V.pill(value, tone)}</span></div>`).join('');
  const body = `<div class="ui-card-b"><span class="ui-label">Customer</span><div class="ui-msg in" style="max-width:none;margin-top:6px;box-shadow:none">${said}</div></div><div class="ui-lines">${lines}</div>`;
  return V.card({ title, iconName: 'shield', body });
}

// Magpie's handoff note with the teammate it went to.
export function handoffCard({ team, text, assignee, color = '#0b7285', priority }) {
  const body = `<div class="ui-card-b" style="font-size:12.5px;line-height:1.5"><div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">${V.avatar('Magpie', { bot: true, size: 'sm' })}<b>Magpie</b><span class="muted">handed to ${team}</span></div>${text}</div><div class="ui-lines"><div>${V.avatar(assignee, { color, size: 'sm' })}<span>Assigned to <b>${assignee}</b></span>${priority ? `<span class="r">${V.pill(priority, priority === 'Urgent' ? 'red' : 'amber', 'dot')}</span>` : ''}</div></div>`;
  return V.card({ title: 'Handoff note', iconName: 'hand', right: V.pill('Team only'), body });
}

// An automation rule. when: string, ifs and thens: arrays of strings.
export function ruleCard({ title, when = 'Conversation created', ifs, thens }) {
  const chips = (list, tone) => list.map(text => V.pill(text, tone)).join('');
  const body = `<div class="ui-rule"><div><span class="k">When</span><div class="chips">${V.pill(when)}</div></div><div><span class="k">If</span><div class="chips">${chips(ifs)}</div></div><div><span class="k">Then</span><div class="chips">${chips(thens, 'blue')}</div></div></div>`;
  return V.card({ title: `Automation · ${title}`, iconName: 'route', right: '<span class="ui-switch on"></span>', body, cls: 'wide' });
}

// A help center article or web page Magpie reads. paras: HTML strings, wrap the quoted fact in .ui-mark.
// The address bar gets width:0 so a long address never makes the window wider than its column.
export function pageCard({ url, label, title, paras, pills = [V.pill('Read by Magpie', 'blue')] }) {
  return V.win(`<div class="ui ui-article"><span class="ui-label">${label}</span><h6 style="margin-top:8px">${title}</h6>${paras.map(text => `<p>${text}</p>`).join('')}<div style="display:flex;gap:6px;margin-top:12px;flex-wrap:wrap">${pills.join('')}</div></div>`, { url }).replace('class="ui-url"', 'class="ui-url" style="width:0"');
}

// Knowledge sources. rows: [[icon, name, sub, pillText, tone]]
export function knowledgeCard({ title = 'Knowledge', rows }) {
  const body = `<div class="ui-lines">${rows.map(([ic, name, sub, tag, tone = 'green']) => `<div><span class="ico">${icon(ic)}</span><div><b>${name}</b><small>${sub}</small></div><span class="r">${V.pill(tag, tone)}</span></div>`).join('')}</div>`;
  return V.card({ title, iconName: 'layers', right: '<span class="ui-btn" style="height:24px">Add</span>', body });
}

// Help centers, one per audience or brand. list: [[domain, audience, articles]]
export function portalsCard(list) {
  const body = `<div class="ui-lines">${list.map(([domain, audience, articles]) => `<div><span class="ico">${icon('book')}</span><div><b>${domain}</b><small>${articles}</small></div><span class="r">${V.pill(audience, 'blue')}</span></div>`).join('')}</div>`;
  return V.card({ title: 'Help centers', iconName: 'book', right: V.pill(`${list.length} live`, 'green', 'dot'), body });
}

// Help center languages. list: [[language, address, state]]
export function languagesCard(list, { quote = true } = {}) {
  const body = `<div class="ui-lines">${list.map(([language, address, state]) => `<div><span class="ico">${icon('globe')}</span><div><b>${language}</b><small>${address}</small></div><span class="r">${V.pill(state, state === 'Default' ? 'dark' : 'green')}</span></div>`).join('')}</div>${quote ? '<div class="ui-quote" style="margin-top:4px">Magpie reads every published version.</div>' : ''}`;
  return V.card({ title: 'Help center · Languages', iconName: 'globe', body });
}

// A row of "Coming" chips, like the one on the Magpie page.
export const soonChips = names => `<div class="logo-row" style="justify-content:flex-start">${names.map(name => `<span class="chip soon">${name}<em>Coming</em></span>`).join('')}</div>`;


// A short conversation on a card: the customer, then Magpie. messages: [['c' | 'm', html, meta]]
export function convoCard({ name, ch, right = '', messages }) {
  const list = messages.map(([who, text, meta]) => (who === 'c' ? V.msgIn(text, meta) : V.msgOut(text, meta))).join('');
  return V.card({ title: name, iconName: 'chat', right: right || V.pill(`${V.channelMark(ch)}${V.channelName(ch)}`), body: `<div class="ui-msgs" style="background:#fafaf8;padding:14px">${list}</div>` });
}

// A card at a fixed width, for the overlapping side of duo() in a split hero, where a phone and a
// full 360px card are wider than the column between 960px and 1200px.
export const narrow = (html, width = 210) => `<div style="width:${width}px">${html}</div>`;

// Connected channels as a list. list: channel keys from src/visuals.mjs
export function channelsCard(list, title = 'Channels') {
  const body = `<div class="ui-lines">${list.map(ch => `<div><span class="ico">${V.channelMark(ch)}</span><b>${V.channelName(ch)}</b><span class="r">${V.pill('Connected', 'green', 'dot')}</span></div>`).join('')}</div>`;
  return V.card({ title, iconName: 'plug', right: `<span class="ui-label">${list.length} connected</span>`, body });
}
