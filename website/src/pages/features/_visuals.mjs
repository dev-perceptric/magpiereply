// Product screens for the feature pages that visuals.mjs doesn't have yet.
// Built from the shared .ui-* kit, with the same demo companies (Tidewell Coffee, Ledgerly).
import { esc, icon } from '../../kit.mjs';
import { app, avatar, card, channelMark, channelName, convRow, msgIn, msgOut, pill, sys, thread, win } from '../../visuals.mjs';

const label = text => `<span class="ui-label">${text}</span>`;
const meter = (percent, tone = '') => `<div class="ui-meter"><i class="${tone}" style="width:${percent}%"></i></div>`;
const row = (inner, cls = '') => `<div${cls ? ` class="${cls}"` : ''}>${inner}</div>`;
const lines = list => `<div class="ui-lines">${list.join('')}</div>`;
const iconBox = name => `<span class="ico">${icon(name)}</span>`;
const chBox = ch => `<span class="ico">${channelMark(ch)}</span>`;
const named = (title, sub) => `<div style="min-width:0"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const right = html => `<span class="r">${html}</span>`;
// Lets a browser window shrink to its column on phones; its address bar otherwise keeps the full URL width.
export const fit = html => `<div style="width:0;min-width:100%">${html}</div>`;

const toggle = (on = true) => `<span class="ui-switch ${on ? 'on' : ''}" style="display:inline-block;vertical-align:middle"></span>`;

// ---------- Magpie: Draft and Auto ----------

export function inboxModes() {
  const modes = [
    ['chat', pill(`${icon('bolt')}Auto`, 'blue')],
    ['email', pill('Draft')],
    ['whatsapp', pill('Draft')],
    ['instagram', pill('Off')],
  ];
  const body = lines(modes.map(([ch, tag]) => row(`${chBox(ch)}<span>${channelName(ch)}</span>${right(tag)}`)));
  return card({ title: 'Mode for each inbox', iconName: 'gear', right: label('Settings, AI agent'), body });
}

export function spendCap({ spent = 18.4, cap = 50 } = {}) {
  const percent = Math.round((spent / cap) * 100);
  const head = `<div class="ui-card-b"><div style="display:flex;align-items:baseline;gap:8px;margin-bottom:12px"><span class="ui-big">$${spent.toFixed(2)}</span><span class="muted" style="font-size:12.5px">of your $${cap} monthly cap</span></div>${meter(percent)}</div>`;
  const facts = `<div class="ui-card-b" style="padding-top:0"><div class="ui-kv"><span>Replies this month</span><b>4,600</b><span>Cost per reply</span><b>$0.004</b></div></div>`;
  return card({ title: 'Usage this month', iconName: 'dollar', right: pill('Cap $50'), body: `${head}${facts}<div class="ui-quote">At the cap, new chats go to your team.</div>` });
}

export function killSwitch() {
  const inboxes = [['chat', true], ['email', true], ['whatsapp', false]];
  const body = lines(inboxes.map(([ch, on]) => row(`${chBox(ch)}<span>${channelName(ch)}</span>${right(toggle(on))}`)));
  const stop = `<div class="ui-card-b" style="border-top:1px solid #f0eee8"><span class="ui-btn" style="width:100%;justify-content:center">${icon('pause', 14)}Turn off everywhere</span></div>`;
  return card({ title: 'Magpie on', iconName: 'bolt', right: toggle(true), body: body + stop });
}

export function handoffThread() {
  const messages = [
    msgIn('This is the third time my order is late. I want a manager.', 'Priya Nair · Website chat'),
    msgOut("I'm sorry, Priya. I've passed this to our support team, and a teammate will reply here shortly.", 'Magpie'),
    sys('Handed to Support · note added'),
  ];
  return app({ layout: 'two', minHeight: 1, cols: [thread({ name: 'Conversation #5110', ch: 'chat', messages, badges: [pill('Handed off', 'amber')] })] });
}

// ---------- Magpie: Knowledge ----------

export function helpCenterSync() {
  const articles = [
    ['How long does shipping take?', 'Published', pill('Read', 'green')],
    ['Can I return an opened bag?', 'Published', pill('Read', 'green')],
    ['Pause or skip a subscription', 'Changed 3 min ago', pill('Reading', 'blue')],
    ['Return a damaged item', 'Draft', pill('Skipped')],
  ];
  const body = lines(articles.map(([title, sub, tag]) => row(`${iconBox('book')}${named(title, sub)}${right(tag)}`)));
  return card({ title: 'Help center', iconName: 'book', right: pill('Every 15 min', 'green'), body: `${body}<div class="ui-quote">Only published articles. Drafts stay private.</div>` });
}

export function websites() {
  const sites = [
    ['tidewellcoffee.com', '38 pages', pill('Read daily', 'green')],
    ['tidewellcoffee.com/faq', '12 pages', pill('Read daily', 'green')],
    ['wholesale.tidewellcoffee.com', '9 pages', pill('Reading', 'blue')],
  ];
  const add = `<div class="ui-card-b" style="display:flex;gap:8px"><span class="ui-field" style="flex:1">https://</span><span class="ui-btn dark" style="height:32px">Add</span></div>`;
  const body = lines(sites.map(([name, sub, tag]) => row(`${iconBox('globe')}${named(name, sub)}${right(tag)}`)));
  return card({ title: 'Websites', iconName: 'globe', right: label('3 of 5'), body: body + add });
}

export function files() {
  const list = [
    ['wholesale-terms.pdf', '12 pages', pill('Ready', 'green')],
    ['price-list.xlsx', '2 sheets, tables kept', pill('Ready', 'green')],
    ['warranty-terms.docx', '4 pages', pill('Ready', 'green')],
    ['returns-policy.docx', '3 pages', pill('Reading', 'blue')],
  ];
  const body = lines(list.map(([name, sub, tag]) => row(`${iconBox('file')}${named(name, sub)}${right(tag)}`)));
  return card({ title: 'Files', iconName: 'file', right: label('4 of 50'), body: `${body}<div class="ui-quote">PDF, Word, PowerPoint, Excel, HTML, Markdown or text, up to 20 MB.</div>` });
}

export function knowledgeSearch() {
  const passages = [
    ['Discounts and offers', 'Help center', pill('Cited', 'blue')],
    ['Billing and plans', 'Help center', pill('Kept', 'green')],
    ['ledgerly.com/pricing', 'Website', pill('Kept', 'green')],
    ['education-terms.pdf', 'File', pill('Kept', 'green')],
  ];
  const query = `<div class="ui-card-b">${label('Customer asked')}<div class="ui-msg in" style="max-width:none;margin-top:6px;box-shadow:none">Do you do anything for students?</div></div>`;
  const found = `<div class="ui-card-b" style="padding-top:0;display:flex;gap:6px;flex-wrap:wrap">${pill('12 found by meaning and keyword')}${pill('Best 4 kept', 'blue')}</div>`;
  const body = lines(passages.map(([title, sub, tag]) => row(`${iconBox('search')}${named(title, sub)}${right(tag)}`)));
  return card({ title: 'Searched knowledge', iconName: 'search', right: label('Trace'), body: query + found + body });
}

// ---------- Magpie: Tests and Traces ----------

export function replayList() {
  const cases = [
    ['Can I pause my plan?', pill('Same', 'green')],
    ['Do you ship to Norway?', pill('Fine', 'blue')],
    ['How do I change my billing date?', pill('Same', 'green')],
    ['Is there a student discount?', pill('Wrong', 'red')],
    ['Can I add a second admin?', pill('Same', 'green')],
  ];
  const head = `<div class="ui-card-b" style="display:flex;align-items:baseline;gap:8px"><span class="ui-big">28</span><span class="muted" style="font-size:12.5px">of 30 past chats passed</span></div>`;
  const body = lines(cases.map(([question, grade]) => row(`<span style="min-width:0">${question}</span>${right(grade)}`)));
  return card({ title: 'Replay test', iconName: 'flask', right: pill('Auto unlocked', 'green'), body: head + body });
}

export function replayCompare() {
  const side = (who, text, tone) => `<div style="padding:12px 14px;${tone ? 'background:#fdf6f7' : ''}">${label(who)}<p style="font-size:12.5px;line-height:1.5;margin-top:6px">${text}</p></div>`;
  const body = `<div class="ui-card-b" style="font-size:12.5px;padding-bottom:4px">${label('Customer')}<div style="margin-top:6px">Is there a student discount?</div></div><div style="display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #f0eee8;margin-top:8px">${side('Your team sent', 'Yes, 20% off any plan with a school email. Apply from Settings, Billing.')}<div style="border-left:1px solid #f0eee8">${side('Magpie would send', "We don't have a student discount right now.", true)}</div></div>`;
  return card({ title: 'Side by side', iconName: 'list', right: pill('Wrong', 'red'), body });
}

export function tracesTable() {
  const turns = [
    ['#2381', 'Maya Chen', pill('Sent as written', 'green'), '2.1 s', '$0.004'],
    ['#2379', 'Jordan Lee', pill('Solved by Magpie', 'blue'), '3.6 s', '$0.004'],
    ['#2376', 'Priya Nair', pill('Handed off', 'amber'), '2.9 s', '$0.003'],
    ['#2372', 'Sam Patel', pill('Edited'), '4.4 s', '$0.005'],
  ];
  const grid = 'display:grid;grid-template-columns:minmax(0,1fr) auto 44px 48px;gap:10px;align-items:center';
  const head = `<div style="${grid};padding:8px 14px;border-bottom:1px solid #f0eee8">${label('Turn')}${label('Outcome')}${label('Time')}${label('Cost')}</div>`;
  const body = turns.map(([id, name, outcome, time, cost], index) => `<div style="${grid};padding:9px 14px;font-size:12.5px;border-bottom:1px solid #f3f1ec;${index === 0 ? 'background:var(--accent-soft)' : ''}"><span style="min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>${id}</b> ${name}</span>${outcome}<span class="muted">${time}</span><span class="muted">${cost}</span></div>`).join('');
  return card({ title: 'Traces', iconName: 'list', right: label('Settings, AI agent'), body: head + body, cls: 'wide' });
}

export function outcomes() {
  const list = [
    ['Drafts sent as written', 62, 'green'],
    ['Drafts edited first', 27, ''],
    ['Drafts discarded', 11, 'red'],
  ];
  const auto = [
    ['Solved by Magpie', 70, ''],
    ['Handed off', 30, 'amber'],
  ];
  const bars = items => `<div class="ui-score">${items.map(([name, value, tone]) => `<span>${name}</span><b>${value}%</b><div style="grid-column:1/-1;margin-bottom:6px">${meter(value, tone)}</div>`).join('')}</div>`;
  const body = `<div class="ui-card-b">${label('Draft mode')}<div style="margin-top:10px">${bars(list)}</div></div><div class="ui-card-b" style="border-top:1px solid #f0eee8">${label('Auto mode')}<div style="margin-top:10px">${bars(auto)}</div></div>`;
  return card({ title: 'Outcomes', iconName: 'chart', right: pill('Example'), body });
}

// ---------- Contacts ----------

const PEOPLE = [
  ['Maya Alvarez', '#e8590c', 'maya@brightline.example', 'Brightline', 'chat'],
  ['Jonah Okafor', '#1971c2', 'jonah@brightline.example', 'Brightline', 'email'],
  ['Lena Petrova', '#c2255c', 'lena@kestrel.example', 'Kestrel Labs', 'whatsapp'],
  ['Ravi Shah', '#0ca678', 'ravi@harbor.example', 'Harbor & Co', 'sms'],
  ['Ana Souza', '#2b8a3e', 'ana@fernhill.example', 'Fernhill Cafe', 'instagram'],
];

export function contactsApp() {
  const list = `<div class="ui-col"><div class="ui-colhead"><b>Contacts</b><small>1,284</small></div><div class="ui-tabs"><span class="on">All</span><span>Companies</span><span>Saved</span></div><div class="ui-list">${PEOPLE.map(([name, color, email, company, ch], index) => `<div class="ui-row ${index === 0 ? 'on' : ''}">${avatar(name, { color, ch })}<div style="min-width:0"><div class="top"><b>${name}</b></div><p>${company} · ${email}</p></div></div>`).join('')}</div></div>`;
  const full = html => html.replace('ui-card', 'ui-card full');
  const profile = `<div class="ui-col" style="background:#fbfbf9;min-width:0"><div class="ui-colhead"><b>Maya Alvarez</b>${pill(`${icon('check')}Verified visitor`, 'green')}</div><div style="padding:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;align-items:start">${full(contactFields())}${full(history())}</div></div>`;
  return app({ cols: [list, profile], active: 'users', minHeight: 1 });
}

export function contactFields() {
  const body = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center">${avatar('Maya Alvarez', { color: '#e8590c', size: 'lg', ch: 'chat' })}<div style="min-width:0"><b style="font-size:15px">Maya Alvarez</b><div class="muted" style="font-size:12px">maya@brightline.example · Lisbon</div></div></div><div class="ui-card-b" style="padding-top:0"><div class="ui-kv"><span>Company</span><b>Brightline</b><span>Plan</span><b>Team</b><span>Region</span><b>EU</b><span>Conversations</span><b>7</b></div><div style="display:flex;gap:5px;margin-top:12px">${pill('VIP', 'dark')}${pill('Beta', 'blue')}</div></div>`;
  return card({ title: 'Contact', iconName: 'user', right: label('Custom fields'), body });
}

export function history() {
  const items = [
    ['chat', 'Export fails over 10k rows', 'Today'],
    ['email', 'Invoice for October', 'Oct 30'],
    ['whatsapp', 'Adding a second admin', 'Sep 12'],
  ];
  return card({ title: 'Conversations', iconName: 'inbox', right: label('All channels'), body: lines(items.map(([ch, text, when]) => row(`${chBox(ch)}<span>${text}</span>${right(`<span class="muted">${when}</span>`)}`))) });
}

export function customFields() {
  const fields = [
    ['Plan', 'List', 'Team'],
    ['Region', 'List', 'EU'],
    ['Account manager', 'Text', 'Dana Kim'],
    ['Renewal date', 'Date', 'Mar 1, 2027'],
  ];
  const body = lines(fields.map(([name, type, value]) => row(`${named(name, type)}${right(`<b>${value}</b>`)}`)));
  const labels = `<div class="ui-card-b" style="border-top:1px solid #f0eee8;display:flex;gap:6px;align-items:center">${label('Labels')}${pill('VIP', 'dark')}${pill('Beta', 'blue')}<span class="ui-pill">+ Add</span></div>`;
  return card({ title: 'Custom fields · Maya Alvarez', iconName: 'list', body: body + labels });
}

export function contactNote() {
  const body = `<div class="ui-card-b" style="font-size:12.5px;line-height:1.5"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">${avatar('Dana Kim', { color: '#5f3dc4', size: 'sm' })}<b>Dana Kim</b><span class="muted">2 days ago</span></div>Prefers email. Renewing in March, wants a call about the Team plan first.</div>`;
  return card({ title: 'Private note', iconName: 'lock', right: pill('Team only'), body });
}

export function company() {
  const people = PEOPLE.slice(0, 2).concat([['Tomas Ruiz', '#495057', 'tomas@brightline.example', 'Brightline', 'chat']]);
  const roles = ['Admin', 'Member', 'Member'];
  const head = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center"><span class="ui-av lg" style="background:#0b1220;border-radius:10px">B</span><div><b style="font-size:15px">Brightline</b><div class="muted" style="font-size:12px">brightline.example · 3 people</div></div></div><div class="ui-card-b" style="padding-top:0"><div class="ui-kv"><span>Plan</span><b>Team</b><span>Account manager</span><b>Dana Kim</b><span>Conversations</span><b>14</b></div></div>`;
  const body = lines(people.map(([name, color, email], index) => row(`${avatar(name, { color, size: 'sm' })}${named(name, email)}${right(pill(roles[index]))}`)));
  return card({ title: 'Company', iconName: 'building', body: head + body });
}

export function companyConversations() {
  const rows = [
    { name: 'Maya Alvarez', color: '#e8590c', ch: 'chat', time: '2m', text: 'Export fails over 10k rows', pills: [pill('Open', '', 'dot')] },
    { name: 'Jonah Okafor', color: '#1971c2', ch: 'email', time: '3d', text: 'Can we move to annual billing?', pills: [pill('Resolved', 'green')] },
    { name: 'Tomas Ruiz', color: '#495057', ch: 'chat', time: '1w', text: 'SSO for the whole team?', pills: [pill('Resolved', 'green')] },
  ];
  return card({ title: 'Brightline conversations', iconName: 'inbox', right: label('3 people'), body: `<div>${rows.map(item => convRow(item)).join('')}</div>`, cls: 'wide' });
}

export function identityCheck() {
  const body = `${lines([
    row(`${iconBox('user')}${named('maya@brightline.example', 'Sent by your app')}${right(pill('Signed', 'blue'))}`),
    row(`${iconBox('lock')}${named('Identity check', 'Matches your secret key')}${right(pill(`${icon('check')}Valid`, 'green'))}`),
    row(`${iconBox('users')}${named('Linked to contact', 'Maya Alvarez, Brightline')}${right(pill('7 chats'))}`),
  ])}<div class="ui-quote">A visitor who changes the email gets a failed check, not Maya's history.</div>`;
  return card({ title: 'Known visitor', iconName: 'shield', body });
}

export function savedFilter() {
  const chips = `<div class="ui-card-b" style="display:flex;gap:6px;flex-wrap:wrap">${pill('Plan is Team', 'blue')}${pill('Region is EU', 'blue')}${pill('Label is VIP', 'blue')}<span class="ui-pill">+ Filter</span></div>`;
  const rows = PEOPLE.slice(0, 3).map(([name, color, email, companyName]) => row(`${avatar(name, { color, size: 'sm' })}${named(name, companyName)}${right(`<span class="muted">${email.split('@')[1]}</span>`)}`));
  return card({ title: 'Team plan in EU', iconName: 'users', right: label('214 contacts'), body: chips + lines(rows) });
}

export function mergeContacts() {
  const person = (email, sub) => row(`${avatar('Jonah Okafor', { color: '#1971c2', size: 'sm' })}${named(email, sub)}`);
  const body = `${lines([person('jonah@brightline.example', '5 conversations · Email'), person('+1 415 555 0144', '2 conversations · WhatsApp')])}<div class="ui-card-b" style="display:flex;justify-content:space-between;align-items:center"><span class="muted" style="font-size:12px">Keeps every conversation</span><span class="ui-btn dark">Merge</span></div>`;
  return card({ title: 'Possible duplicate', iconName: 'users', right: pill('2 profiles', 'amber'), body });
}

export function csvImport() {
  const fileRow = lines([row(`${iconBox('file')}${named('contacts-2026.csv', '1,212 rows · name, email, phone, plan')}`)]);
  const progress = `<div class="ui-card-b" style="border-top:1px solid #f0eee8">${meter(100, 'green')}<div style="display:flex;justify-content:space-between;margin-top:8px;font-size:12px"><span class="muted">Imported</span><b>1,212 contacts</b></div></div>`;
  return card({ title: 'Import contacts', iconName: 'file', right: pill('Done', 'green'), body: fileRow + progress });
}

// ---------- Automations ----------

export function rulePart(kind, items) {
  const parts = { when: ['When', 'bolt'], if: ['If', 'list'], then: ['Then', 'route'] };
  const [title, iconName] = parts[kind];
  const body = `<div class="ui-card-b" style="display:grid;gap:8px">${items.map(item => `<span class="ui-field">${item}</span>`).join('')}</div>`;
  return card({ title, iconName, body });
}

export function ruleBilling() {
  const body = `<div class="ui-rule"><div><span class="k">On</span><div class="chips">${pill('Message created')}</div></div><div><span class="k">If</span><div class="chips">${pill('Message has "invoice"')}${pill('or "refund"')}</div></div><div><span class="k">Then</span><div class="chips">${pill('Assign to Billing', 'blue')}${pill('Add label billing', 'blue')}</div></div></div><div class="ui-quote">Ran on 41 chats today.</div>`;
  return card({ title: 'Rule: billing questions', iconName: 'route', right: toggle(true), body, cls: 'wide' });
}

export function ruleResult() {
  const messages = [
    msgIn('Hi, can you resend the invoice for October? Our finance team needs it.', 'Jonah Okafor · Email'),
    sys('Rule "billing questions" assigned this to Billing'),
    sys('Label billing added'),
  ];
  return app({ layout: 'two', minHeight: 1, cols: [thread({ name: 'Jonah Okafor', ch: 'email', messages, badges: [pill('Billing', 'blue')] })] });
}

export function macro() {
  const stepsList = [
    ['tag', 'Add label', pill('bug', 'blue')],
    ['users', 'Assign team', pill('Engineering', 'blue')],
    ['lock', 'Private note', pill('Steps to reproduce')],
    ['clock', 'Snooze', pill('1 day')],
  ];
  const body = lines(stepsList.map(([ic, name, value], index) => row(`<span class="ui-label" style="width:14px">${index + 1}</span>${iconBox(ic)}<span>${name}</span>${right(value)}`)));
  return card({ title: 'Macro: hand to engineering', iconName: 'bolt', right: pill('Team'), body: `${body}<div class="ui-card-b" style="border-top:1px solid #f0eee8"><span class="ui-btn dark">Run macro</span></div>` });
}

export function cannedPicker() {
  const options = [
    ['/refund-status', 'Refunds show up in 5 to 10 business days...'],
    ['/refund-policy', 'You can return unopened bags within 30 days...'],
    ['/refund-damaged', "Sorry it arrived damaged. Send us a photo and..."],
  ];
  const menu = `<div style="margin:0 12px 8px;background:#fff;border:1px solid #e3e1da;border-radius:10px;box-shadow:var(--shadow);overflow:hidden">${options.map(([code, text], index) => `<div style="padding:9px 12px;font-size:12.5px;border-bottom:1px solid #f3f1ec;${index === 0 ? 'background:var(--accent-soft)' : ''}"><b style="font-family:var(--mono);font-size:12px">${code}</b><div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(text)}</div></div>`).join('')}</div>`;
  const composer = `<div class="ui-composer"><span style="color:var(--ink);font-family:var(--mono)">/refund</span><span class="send">Send</span></div>`;
  const messages = [msgIn('Hi, I sent my return back last week. When do I get my money?', 'Maya Chen · Email')];
  const col = `<div class="ui-col ui-thread"><div class="ui-thead"><b>Maya Chen</b>${pill(`${channelMark('email')}Email`)}</div><div class="ui-msgs">${messages.join('')}</div>${menu}${composer}</div>`;
  return app({ layout: 'two', minHeight: 1, cols: [col] });
}

export function cannedPreview() {
  const body = `<div class="ui-card-b" style="font-size:12.5px;line-height:1.5">Hi <span class="ui-mark">Maya</span>, refunds show up in 5 to 10 business days after we receive your return. You'll get an email when it's on its way.</div><div class="ui-card-b" style="padding-top:0;display:flex;gap:6px">${pill('Shared with the team')}${pill('Name filled in', 'blue')}</div>`;
  return card({ title: 'Saved reply · /refund-status', iconName: 'chat', body });
}

export function autoAssign() {
  const team = [
    ['Sam Ortiz', '#0b7285', pill('Next', 'blue'), 'Online'],
    ['Dana Kim', '#5f3dc4', pill('Online', 'green', 'dot'), '3 open'],
    ['Alex Moreau', '#868e96', pill('Away'), 'Skipped'],
  ];
  const body = lines(team.map(([name, color, tag, sub]) => row(`${avatar(name, { color, size: 'sm' })}${named(name, sub)}${right(tag)}`)));
  return card({ title: 'Auto-assignment', iconName: 'users', right: `${label('Website chat')}`, body: `${body}<div class="ui-quote">New chats go to the next teammate who is online.</div>` });
}

// ---------- Campaigns ----------

export function webCampaign() {
  const body = `<div class="ui-card-b"><div class="ui-kv"><span>Page</span><b style="font-family:var(--mono);font-weight:500">/products/*</b><span>Show after</span><b>20 seconds</b><span>Sender</span><b>Dana Kim</b><span>Inbox</span><b>Website chat</b></div></div><div class="ui-lines" style="border-top:1px solid #f0eee8"><div><span>Business hours only</span>${right(toggle(true))}</div></div><div class="ui-card-b" style="border-top:1px solid #f0eee8">${label('Message')}<div style="font-size:12.5px;margin-top:6px">Not sure which roast to pick? Ask us here.</div></div>`;
  return card({ title: 'Campaign: roast help', iconName: 'megaphone', right: toggle(true), body });
}

export function campaignWidget({ reply = true, width = 300 } = {}) {
  const answer = reply ? msgOut('Which one is best for a French press?') : '';
  return `<div class="ui ui-widget" style="width:${width}px"><div class="ui-widget-h">${avatar('Dana Kim', { color: '#5f3dc4' })}<div><b>Dana Kim</b><small>Tidewell Coffee</small></div></div><div class="ui-widget-b" style="min-height:0">${msgIn('Not sure which roast to pick? Ask us here.', 'Campaign')}${answer}</div><div class="ui-widget-f">Write a message...</div></div>`;
}

export function campaignPage() {
  const product = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:22px"><div style="aspect-ratio:1;border-radius:10px;background:linear-gradient(135deg,#f3e6d8,#e2c9ad);display:grid;place-items:end start;padding:12px">${pill('Whole bean')}</div><div style="display:flex;flex-direction:column;gap:8px">${label('Single origin')}<b style="font-size:18px;letter-spacing:-.02em">Ridgeline blend</b><span class="muted" style="font-size:12.5px;line-height:1.5">Dark chocolate, cherry and a long, sweet finish.</span><b style="font-size:15px">$18.00</b><span class="ui-btn dark" style="align-self:flex-start">Add to cart</span></div></div>`;
  const bubble = `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;padding:0 18px 18px"><div class="ui-msg in" style="max-width:220px;align-self:flex-end"><span class="meta">Dana Kim · Tidewell</span>Not sure which roast to pick? Ask us here.</div><span class="ui-launcher" style="color:#fff">${icon('chat')}</span></div>`;
  return fit(win(`<div class="ui" style="background:#fff">${product}${bubble}</div>`, { url: 'tidewellcoffee.com/products/ridgeline' }));
}

export function smsCampaign() {
  const body = `<div class="ui-card-b" style="display:flex;gap:6px;flex-wrap:wrap">${pill('Label vip', 'blue')}${pill('186 contacts')}${pill('Fri, 10:00')}</div><div class="ui-card-b" style="padding-top:0;font-size:12.5px;line-height:1.5">Our winter sale starts Friday. VIPs get early access: reply YES for the link.</div>`;
  return card({ title: 'SMS campaign', iconName: 'sms', right: pill('Scheduled', 'blue'), body });
}

export function campaignTiming() {
  const body = lines([
    row(`<span>Show after</span>${right('<span class="ui-field" style="white-space:nowrap">20 seconds</span>')}`),
    row(`<span>Business hours only</span>${right(toggle(true))}`),
    row(`<span>Inbox</span>${right(pill('Website chat'))}`),
  ]);
  return card({ title: 'Timing', iconName: 'clock', right: toggle(true), body });
}

export function campaignReplies() {
  const tag = pill(`${icon('megaphone')}Campaign reply`, 'blue');
  const rows = [
    { name: 'Ravi Shah', color: '#0ca678', ch: 'sms', time: '1m', text: 'YES', pills: [tag] },
    { name: 'Lena Petrova', color: '#c2255c', ch: 'sms', time: '3m', text: 'Which sizes does the sale cover?', pills: [tag, pill(`${icon('sparkle')}Magpie drafted`, 'blue')] },
    { name: 'Ana Souza', color: '#2b8a3e', ch: 'chat', time: '9m', text: 'Which one is best for a French press?', pills: [tag] },
    { name: 'Maya Chen', color: '#e8590c', ch: 'whatsapp', time: '14m', text: 'I think I was charged twice', pills: [pill('Open', '', 'dot')] },
  ];
  const list = `<div class="ui-col"><div class="ui-colhead"><b>All conversations</b><small>4 new</small></div><div class="ui-tabs"><span>Mine</span><span>Unassigned</span><span class="on">All</span></div><div class="ui-list">${rows.map((item, index) => convRow({ ...item, on: index === 1 })).join('')}</div></div>`;
  const messages = [
    msgOut('Our winter sale starts Friday. VIPs get early access: reply YES for the link.', 'Campaign · Fri 10:00'),
    msgIn('Which sizes does the sale cover?', 'Lena Petrova · SMS'),
  ];
  return app({ cols: [list, thread({ name: 'Lena Petrova', ch: 'sms', messages, badges: [pill('vip', 'blue')] })], minHeight: 1 });
}

// ---------- Reports ----------

const REPORTS_NAV = ['Overview', 'Conversations', 'Agents', 'Labels', 'Inboxes', 'Teams', 'CSAT', 'Magpie'];

export function reportsApp() {
  const tabs = `<div class="ui-tabs" style="overflow:hidden;white-space:nowrap">${REPORTS_NAV.map((name, index) => `<span class="${index === 0 ? 'on' : ''}">${name}</span>`).join('')}</div>`;
  const metrics = `<div class="ui-metrics"><div><small>First reply</small><b>3m 40s</b><em>-41%</em></div><div><small>Resolution</small><b>2h 05m</b><em>-18%</em></div><div><small>Conversations</small><b>412</b><em>+9%</em></div></div>`;
  const chart = `<div class="ui-chart" style="height:150px;padding-top:16px">${[38, 52, 46, 64, 58, 30, 24, 44, 60, 55, 70, 62, 34, 28].map(height => `<div><i style="height:${height}%"></i></div>`).join('')}</div><div class="ui-legend"><span>Conversations per day</span></div>`;
  const head = `<div class="ui-colhead"><b>Reports</b><span style="display:flex;gap:6px">${pill('Last 14 days')}<span class="ui-btn" style="height:24px">${icon('file', 12)}CSV</span></span></div>`;
  return app({ layout: 'two', active: 'chart', minHeight: 1, cols: [`<div class="ui-col" style="min-width:0">${head}${tabs}${metrics}${chart}</div>`] });
}

export function rangeCompare() {
  const metrics = [
    ['First reply time', '3m 40s', '6m 12s'],
    ['Resolution time', '2h 05m', '2h 32m'],
    ['Conversations', '412', '378'],
    ['Resolutions', '398', '360'],
  ];
  const grid = 'display:grid;grid-template-columns:minmax(0,1fr) 64px 64px;gap:10px;align-items:center';
  const head = `<div style="${grid};padding:8px 14px;border-bottom:1px solid #f0eee8">${label('Metric')}${label('Nov')}${label('Oct')}</div>`;
  const body = metrics.map(([name, now, before]) => `<div style="${grid};padding:9px 14px;font-size:12.5px;border-bottom:1px solid #f3f1ec"><span>${name}</span><b>${now}</b><span class="muted">${before}</span></div>`).join('');
  const picker = `<div class="ui-card-b" style="display:flex;gap:8px;align-items:center"><span class="ui-field" style="flex:1;white-space:nowrap">${icon('clock', 14)}&nbsp; Nov 1 to Nov 30, 2026</span>${pill('vs previous', 'blue')}</div>`;
  const download = `<div class="ui-card-b"><span class="ui-btn">${icon('file', 12)}Download CSV</span></div>`;
  return card({ title: 'Conversations report', iconName: 'chart', body: picker + head + body + download });
}

export function liveView() {
  const counts = `<div class="ui-metrics" style="grid-template-columns:repeat(4,1fr)"><div><small>Open</small><b>23</b></div><div><small>Unattended</small><b>4</b></div><div><small>Unassigned</small><b>2</b></div><div><small>Pending</small><b>7</b></div></div>`;
  const agents = lines([
    row(`${avatar('Sam Ortiz', { color: '#0b7285', size: 'sm' })}<span>Sam Ortiz</span>${right(pill('Online', 'green', 'dot'))}`),
    row(`${avatar('Dana Kim', { color: '#5f3dc4', size: 'sm' })}<span>Dana Kim</span>${right(pill('Busy', 'amber', 'dot'))}`),
    row(`${avatar('Alex Moreau', { color: '#868e96', size: 'sm' })}<span>Alex Moreau</span>${right(pill('Offline', '', 'dot'))}`),
  ]);
  return card({ title: 'Right now', iconName: 'eye', right: pill('Live', 'green', 'dot'), body: counts + agents, cls: 'wide' });
}

export function trafficHeatmap() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = 12;
  const level = (day, hour) => {
    const weekday = day < 5 ? 1 : 0.35;
    const midday = 1 - Math.abs(hour - 5.5) / 7;
    return Math.max(0.08, Math.min(1, weekday * midday * (0.8 + ((day * 7 + hour * 3) % 5) / 10)));
  };
  const cells = days.map((day, dayIndex) => `<span class="ui-label" style="align-self:center">${day}</span>${Array.from({ length: hours }, (_, hour) => `<i style="display:block;height:16px;border-radius:3px;background:rgba(36,80,255,${level(dayIndex, hour).toFixed(2)})"></i>`).join('')}`).join('');
  const axis = `<span></span>${['8a', '', '10a', '', '12p', '', '2p', '', '4p', '', '6p', ''].map(text => `<span class="ui-label" style="text-align:center">${text}</span>`).join('')}`;
  const body = `<div class="ui-card-b"><div style="display:grid;grid-template-columns:30px repeat(${hours},1fr);gap:3px">${cells}${axis}</div></div>`;
  return card({ title: 'Conversation traffic', iconName: 'clock', right: pill('By hour'), body, cls: 'wide' });
}

export function agentBoard() {
  const team = [
    ['Sam Ortiz', '#0b7285', '142', '2m 50s', '96%'],
    ['Dana Kim', '#5f3dc4', '118', '3m 35s', '93%'],
    ['Keren Ito', '#e8590c', '97', '4m 10s', '95%'],
    ['Alex Moreau', '#868e96', '61', '5m 05s', '89%'],
  ];
  const grid = 'display:grid;grid-template-columns:minmax(0,1fr) 36px 54px 40px;gap:8px;align-items:center';
  const head = `<div style="${grid};padding:8px 14px;border-bottom:1px solid #f0eee8">${label('Agent')}${label('Chats')}${label('Reply')}${label('CSAT')}</div>`;
  const body = team.map(([name, color, chats, reply, csat]) => `<div style="${grid};padding:8px 14px;font-size:12.5px;border-bottom:1px solid #f3f1ec"><span style="display:flex;gap:8px;align-items:center;min-width:0">${avatar(name, { color, size: 'sm' })}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</span></span><b>${chats}</b><span class="muted">${reply}</span><b>${csat}</b></div>`).join('');
  return card({ title: 'By agent', iconName: 'users', right: pill('This month'), body: head + body });
}

export function labelBars() {
  const list = [['Billing', 128], ['Shipping', 96], ['Returns', 64], ['Bug', 41]];
  const body = `<div class="ui-card-b"><div class="ui-score">${list.map(([name, value]) => `<span>${pill(name, 'blue')}</span><b>${value}</b><div style="grid-column:1/-1;margin-bottom:6px">${meter((value / 128) * 100)}</div>`).join('')}</div></div>`;
  return card({ title: 'By label', iconName: 'tag', right: pill('This month'), body });
}

export function inboxBreakdown() {
  const list = [['chat', 168, '1m 55s'], ['email', 121, '3h 10m'], ['whatsapp', 84, '4m 20s'], ['instagram', 39, '6m 05s']];
  const body = lines(list.map(([ch, count, reply]) => row(`${chBox(ch)}${named(channelName(ch), `First reply ${reply}`)}${right(`<b>${count}</b>`)}`)));
  return card({ title: 'By inbox', iconName: 'inbox', right: pill('This month'), body });
}

export function magpieReport() {
  const metrics = `<div class="ui-metrics"><div><small>Solved by Magpie</small><b>38%</b></div><div><small>Handed off</small><b>61</b></div><div><small>Spend</small><b>$18.40</b></div></div>`;
  const reasons = lines([
    row(`<span>Customer asked for a person</span>${right('<b>24</b>')}`),
    row(`<span>Not in your sources</span>${right('<b>19</b>')}`),
    row(`<span>Refund to approve</span>${right('<b>11</b>')}`),
    row(`<span>Two answers, still open</span>${right('<b>7</b>')}`),
  ]);
  return card({ title: 'Magpie this month', iconName: 'sparkle', right: pill('Example'), body: `${metrics}<div class="ui-card-b" style="padding-bottom:0">${label('Why it handed off')}</div>${reasons}`, cls: 'wide' });
}

// ---------- Surveys ----------

const FACES = ['😞', '🙁', '😐', '🙂', '😍'];
const faces = (on = 4) => `<div class="ui-stars">${FACES.map((face, index) => `<span class="${index === on ? 'on' : ''}">${face}</span>`).join('')}</div>`;

export function surveyWidget() {
  const ask = `<div class="ui-msg in" style="max-width:none"><span class="meta">Survey</span>How was your conversation today?<div style="margin-top:10px">${faces(4)}</div></div>`;
  return `<div class="ui ui-widget" style="width:300px"><div class="ui-widget-h">${avatar('Tidewell', { color: '#8a5a2b' })}<div><b>Tidewell Coffee</b><small>Conversation resolved</small></div></div><div class="ui-widget-b" style="min-height:0">${msgIn('Your new grinder ships today. Anything else I can help with?')}${msgOut('No, that was all, thanks!')}${sys('Conversation resolved')}${ask}</div><div class="ui-widget-f">Tell us more (optional)</div></div>`;
}

export function surveyLink() {
  return `<div class="ui ui-phone"><div class="ui-phone-in" style="background:#efeae2"><div class="ui-phone-top">${avatar('Tidewell Coffee', { color: '#8a5a2b', size: 'sm' })}<div><b>Tidewell Coffee</b><small>online</small></div></div><div class="ui-phone-msgs"><div class="ui-bub">Glad we could help, Ana! How did we do? Rate this conversation: <span style="color:#1971c2;text-decoration:underline;word-break:break-all">tidewell.magpiereply.com/survey/r/8f2c</span><small>16:02</small></div><div class="ui-bub me">Done, 5 stars ☕<small>16:03</small></div></div></div></div>`;
}

export function surveySettings() {
  const inboxes = [
    ['chat', 'In the chat widget', true],
    ['email', 'As a link', true],
    ['whatsapp', 'As a link', true],
    ['instagram', 'Off', false],
  ];
  const body = lines(inboxes.map(([ch, sub, on]) => row(`${chBox(ch)}${named(channelName(ch), sub)}${right(toggle(on))}`)));
  return card({ title: 'Satisfaction survey', iconName: 'star', right: label('For each inbox'), body: `${body}<div class="ui-quote">Sent once, when the conversation is resolved.</div>` });
}

export function rating() {
  const body = `<div class="ui-card-b" style="font-size:12.5px"><div style="display:flex;justify-content:space-between;align-items:center">${faces(4)}</div><div style="display:flex;align-items:baseline;gap:8px;margin-top:14px"><span class="ui-big">5</span><span class="muted">of 5</span></div></div><div class="ui-card-b" style="border-top:1px solid #f0eee8;font-size:12.5px">${label('Comment')}<div style="margin-top:6px;line-height:1.5">"Sam sorted it in two minutes, thank you!"</div></div><div class="ui-lines" style="border-top:1px solid #f0eee8"><div>${avatar('Sam Ortiz', { color: '#0b7285', size: 'sm' })}<span>Answered by <b>Sam Ortiz</b></span>${right('<span class="muted">Website chat</span>')}</div></div>`;
  return card({ title: 'Conversation #2381', iconName: 'star', right: pill('Rated', 'green'), body });
}

export function csatReport() {
  const metrics = `<div class="ui-metrics"><div><small>Satisfaction</small><b>94%</b><em>+3 pts</em></div><div><small>Responses</small><b>312</b></div><div><small>Response rate</small><b>41%</b></div></div>`;
  const responses = [
    ['Ana Souza', '#2b8a3e', 4, 'Quick and friendly.', 'Sam Ortiz'],
    ['Tom Becker', '#495057', 3, 'Found my answer in the help center.', 'Magpie'],
    ['Priya Nair', '#c2255c', 1, 'Third late order, still waiting.', 'Dana Kim'],
    ['Jordan Lee', '#7048e8', 4, '', 'Magpie'],
  ];
  const grid = 'display:grid;grid-template-columns:minmax(0,1.1fr) 26px minmax(0,1.6fr) minmax(0,.8fr);gap:10px;align-items:center';
  const head = `<div style="${grid};padding:8px 14px;border-bottom:1px solid #f0eee8">${label('Contact')}${label('')}${label('Comment')}${label('Agent')}</div>`;
  const body = responses.map(([name, color, score, comment, agent]) => `<div style="${grid};padding:9px 14px;font-size:12.5px;border-bottom:1px solid #f3f1ec;${score < 2 ? 'background:#fff9e8' : ''}"><span style="display:flex;gap:8px;align-items:center;min-width:0">${avatar(name, { color, size: 'sm' })}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</span></span><span style="font-size:16px">${FACES[score]}</span><span class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${comment || '—'}</span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${agent}</span></div>`).join('');
  const filters = `<div class="ui-card-b" style="display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #f0eee8">${pill('Agent: All')}${pill('Inbox: Website chat', 'blue')}${pill('Team: All')}${pill('Rating: All')}</div>`;
  return card({ title: 'Reports · CSAT', iconName: 'star', right: pill('Last 30 days'), body: metrics + filters + head + body, cls: 'full' });
}

export function lowRatings() {
  const list = [
    ['Priya Nair', '#c2255c', 'Late order', '2 of 5'],
    ['Jonah Okafor', '#1971c2', 'Export issue', '3 of 5'],
  ];
  const body = lines(list.map(([name, color, topic, score]) => row(`${avatar(name, { color, size: 'sm' })}${named(name, topic)}${right(pill(score, 'amber'))}`)));
  return card({ title: 'Low ratings', iconName: 'star', right: label('This week'), body: `${body}<div class="ui-card-b" style="border-top:1px solid #f0eee8;display:flex;gap:6px"><span class="ui-btn dark">Open conversation</span><span class="ui-btn">Add a note</span></div>` });
}
