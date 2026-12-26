// Screens for the pages about setting Magpie up: product overview, procedures, MCP, the channel pages and use cases.
import { icon, logo } from '../../kit.mjs';
import { card, pill } from '../../visuals.mjs';

const ico = content => `<span class="ico">${content}</span>`;
const line = (lead, title, sub, right = '') => `<div>${lead}<div><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right ? `<span class="r">${right}</span>` : ''}</div>`;

// A procedure as the editor shows it. steps: [[kind, text, { app, team, inside }]]
const KINDS = { say: 'Instruction', look: 'Look up', if: 'If', hand: 'Hand off', end: 'End' };
export function procedureCard({ title, when, steps }) {
  let number = 0;
  const rows = steps.map(([kind, text, { app, team, inside } = {}]) => {
    number += inside ? 0 : 1;
    const lead = inside ? '<span style="width:26px;flex:none"></span>' : ico(`<b style="font-size:12px">${number}</b>`);
    const mark = app ? `${logo(app)} ` : '';
    return `<div>${lead}<div><small>${KINDS[kind]}${team ? ` · ${team} team` : ''}</small><span>${mark ? `<span style="display:inline-flex;width:13px;vertical-align:-2px;margin-right:5px">${mark}</span>` : ''}${text}</span></div></div>`;
  }).join('');
  const intro = `<div class="ui-card-b" style="border-bottom:1px solid #f3f3f3"><span class="ui-label">When</span><div style="font-size:12.5px;margin-top:4px">${when}</div></div>`;
  return card({ title, iconName: 'list', right: pill('Live', 'green', 'dot'), body: `${intro}<div class="ui-lines">${rows}</div>` });
}

// Suggested changes on the review page. changes: [[op, title, text]]
export function reviewCard({ from = 'Agent setup', changes }) {
  const rows = changes.map(([op, title, text]) => `<div class="ui-card-b" style="border-bottom:1px solid #f3f3f3"><div style="display:flex;gap:8px;align-items:center">${pill(op, op === 'New' ? 'green' : 'blue')}<b style="font-size:13px">${title}</b></div><p style="font-size:12.5px;line-height:1.5;margin:8px 0 10px;color:var(--text-2)">${text}</p><div style="display:flex;gap:6px"><span class="ui-btn dark">Keep</span><span class="ui-btn">Edit</span><span class="ui-btn">Drop</span></div></div>`).join('');
  return card({ title: 'Review drafts', iconName: 'eye', right: `<span class="ui-label">${from}</span>`, body: rows });
}

// A key for another AI app.
export function appKeyCard() {
  const rows = [
    line(ico(icon('globe')), 'Address', 'agent.magpiereply.com/mcp', '<span class="ui-btn" style="height:24px">Copy</span>'),
    line(ico(logo('claude')), 'Claude on my laptop', 'Last used today', '<span class="ui-btn" style="height:24px">Revoke</span>'),
  ];
  return card({ title: 'Connect an AI app', iconName: 'plug', right: '<span class="ui-btn" style="height:24px">Create key</span>', body: `<div class="ui-lines">${rows.join('')}</div>` });
}

// Test questions with the answer you expect. rows: [[question, passed]]
export function questionsCard({ title = 'Test questions', rows }) {
  const passed = rows.filter(([, ok]) => ok).length;
  const lines = rows.map(([question, ok]) => `<div>${ico(icon(ok ? 'check' : 'x'))}<span>${question}</span><span class="r">${ok ? pill('Passed', 'green') : pill('Look again', 'amber')}</span></div>`).join('');
  return card({ title, iconName: 'flask', right: `<span class="ui-label">${passed} of ${rows.length} passed</span>`, body: `<div class="ui-lines">${lines}</div>` });
}

// The form a visitor fills in before the chat starts.
export function beforeChat({ title = 'Tidewell Coffee', color = '#8a5a2b' } = {}) {
  const field = (label, value) => `<div><span class="ui-label">${label}</span><div class="ui-field" style="margin-top:5px;color:var(--ink)">${value}</div></div>`;
  const body = `<div class="ui-card-b" style="display:grid;gap:12px;font-size:12.5px">${field('Name', 'Nina Alvarez')}${field('Work email', 'nina@harborcafe.example')}${field('How many cups a day?', 'About 200')}<span class="ui-btn dark" style="justify-content:center;background:${color}">Start chat</span></div>`;
  return card({ title, iconName: 'chat', right: '<span class="ui-label">Before the chat</span>', body });
}

// The one line that puts the chat on a site.
export function installCard() {
  const rows = [
    line(ico(icon('code')), 'Website code', 'Paste it once, before &lt;/body&gt;', '<span class="ui-btn" style="height:24px">Copy</span>'),
    line(ico(icon('globe')), 'tidewellcoffee.com', 'Chat is on this site', pill('Live', 'green', 'dot')),
    line(ico(icon('bolt')), 'Magpie', 'Writes, your team sends', pill('Draft', 'blue')),
  ];
  return card({ title: 'Website chat', iconName: 'chat', body: `<div class="ui-lines">${rows.join('')}</div>` });
}
