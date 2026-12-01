// Product screens used only by the product pages (inbox, help center, channels, integrations,
// open source, security). Built from the shared .ui-* kit, in the same look as src/visuals.mjs.
import { esc, icon, logo } from '../../kit.mjs';
import { avatar, card, channelMark, msgIn, msgOut, note, pill, sys, terminal, thread, win } from '../../visuals.mjs';

const mono = 'font:400 11.5px/1.5 var(--mono)';

// A row in a .ui-lines list: leading mark, title and subtitle, right side.
const line = (lead, title, sub, right = '') => `<div>${lead}<div style="min-width:0"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right ? `<span class="r">${right}</span>` : ''}</div>`;
const ico = inner => `<span class="ico">${inner}</span>`;
// A brand logo at a fixed size, for places outside .ui-lines and card headers.
const sized = (name, px) => logo(name).replace('<svg ', `<svg width="${px}" height="${px}" `);

// ---------- inbox ----------

// Inboxes list on Settings, with Magpie switched on for some.
export function inboxes() {
  const rows = [
    [ico(channelMark('chat')), 'Website chat', 'tidewellcoffee.com', pill('Magpie on', 'blue')],
    [ico(channelMark('email')), 'support@tidewellcoffee.com', 'Email', pill('Magpie on', 'blue')],
    [ico(channelMark('whatsapp')), 'WhatsApp', '+1 503 555 0142', pill('Connected', 'green', 'dot')],
    [ico(channelMark('instagram')), 'Instagram', '@tidewellcoffee', pill('Connected', 'green', 'dot')],
  ];
  return card({ title: 'Inboxes', iconName: 'inbox', right: '<span class="ui-label">4 connected</span>', body: `<div class="ui-lines">${rows.map(([lead, title, sub, right]) => line(lead, title, sub, right)).join('')}</div>` });
}

// A conversation with an owner, a priority and a private note with a mention.
export function teamThread() {
  return win(thread({
    name: 'Owen Brooks',
    ch: 'email',
    badges: [pill('High', 'red', 'dot')],
    messages: [
      msgIn('Since this morning our SSO login loops back to the sign-in page. Nobody on our team can get in.', 'Owen Brooks · Email · 9:02'),
      sys('Assigned to Sam Ruiz by the Billing team'),
      note('<b>@Dana Kim</b> can you check if this is the same SSO issue from Monday?', 'Private note · Sam Ruiz'),
      msgOut('Thanks Owen, we are on it. I will write back within the hour.', 'Sam Ruiz · Email'),
    ],
  }), { url: 'app.magpiereply.com' });
}

export function teamCard() {
  const rows = [
    ['Sam Ruiz', '#0b7285', pill('Online', 'green', 'dot'), '4 open'],
    ['Dana Kim', '#7048e8', pill('Online', 'green', 'dot'), '3 open'],
    ['Keren Ito', '#c2255c', pill('Busy', 'amber', 'dot'), '5 open'],
    ['Luis Ortega', '#495057', pill('Offline'), '0 open'],
  ];
  const list = rows.map(([name, color, state, open]) => `<div>${avatar(name, { color, size: 'sm' })}<span>${name}</span><span class="r" style="display:flex;gap:8px;align-items:center"><small style="${mono};color:var(--ink-3)">${open}</small>${state}</span></div>`).join('');
  return card({ title: 'Team · Billing', iconName: 'users', right: '<span class="ui-label">4 people</span>', body: `<div class="ui-lines">${list}<div><span>Hand out new chats in turn</span><span class="r"><span class="ui-switch on"></span></span></div></div>` });
}

export function hours() {
  const days = [['Mon to Fri', '9:00 to 18:00'], ['Saturday', '10:00 to 14:00'], ['Sunday', 'Closed']];
  const body = `<div class="ui-card-b"><div class="ui-kv">${days.map(([day, time]) => `<span>${day}</span><b>${time}</b>`).join('')}</div></div><div class="ui-quote">Away message: Thanks for writing! We are back at 9:00 Pacific and will reply first thing.</div>`;
  return card({ title: 'Business hours · Website chat', iconName: 'clock', right: '<span class="ui-switch on"></span>', body });
}

export function savedReplies() {
  const rows = [
    ['/shipping', 'Standard orders arrive in 4 to 7 business days...'],
    ['/refund-timing', 'Refunds reach your card in 5 to 10 business days...'],
    ['/subscription-pause', 'You can pause from Account, Subscriptions...'],
  ];
  const list = rows.map(([code, text], index) => `<div${index === 0 ? ' style="background:var(--brand-tint)"' : ''}><code style="${mono};color:var(--brand);white-space:nowrap">${code}</code><span class="muted" style="min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${text}</span></div>`).join('');
  return card({ title: 'Saved replies', iconName: 'list', body: `<div class="ui-lines">${list}</div><div class="ui-composer" style="margin-top:12px"><span style="color:var(--ink)">Hi {{contact.name}}, /ship</span><span class="send">Send</span></div>` });
}

export function macro() {
  const steps = ['Add label <b>billing</b>', 'Assign to <b>Billing</b> team', 'Send saved reply <b>/refund-timing</b>', 'Resolve the conversation'];
  const body = `<div class="ui-rule">${steps.map((step, index) => `<div><span class="k">Step ${index + 1}</span><span>${step}</span></div>`).join('')}</div>`;
  return card({ title: 'Macro · Refund sent', iconName: 'bolt', right: '<span class="ui-btn" style="height:24px">Run</span>', body });
}

export function knownVisitor() {
  const body = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center">${avatar('Maya Chen', { color: '#e8590c', size: 'lg', ch: 'chat' })}<div><b style="font-size:14px">Maya Chen</b><div class="muted" style="font-size:12px">maya.chen@hey.com</div><div style="margin-top:6px">${pill(`${icon('check')}Identity checked`, 'green')}</div></div></div><div class="ui-quote">Signed in on tidewellcoffee.com, so this chat joins her contact.</div>`;
  return card({ title: 'Website chat · known visitor', iconName: 'user', body });
}

export function agentReport() {
  const rows = [
    ['Sam Ruiz', '#0b7285', '142', '1m 50s', '96%'],
    ['Dana Kim', '#7048e8', '118', '2m 30s', '93%'],
    ['Keren Ito', '#c2255c', '131', '2m 05s', '95%'],
  ];
  const head = `<div style="background:#fbfbf9"><span class="ui-label" style="flex:1">Agent</span><span class="ui-label" style="width:48px;text-align:right">Chats</span><span class="ui-label" style="width:64px;text-align:right">First reply</span><span class="ui-label" style="width:44px;text-align:right">CSAT</span></div>`;
  const list = rows.map(([name, color, chats, first, csat]) => `<div>${avatar(name, { color, size: 'sm' })}<span style="flex:1">${name}</span><b style="width:48px;text-align:right">${chats}</b><span style="width:64px;text-align:right">${first}</span><b style="width:44px;text-align:right;color:var(--ok)">${csat}</b></div>`).join('');
  return card({ title: 'Reports · Agents', iconName: 'users', right: pill('This week'), body: `<div class="ui-lines">${head}${list}</div>` });
}

// ---------- help center ----------

export function articleList() {
  const rows = [
    ['How long does shipping take?', 'Shipping and delivery', pill('Published', 'green')],
    ['Shipping to Canada and the UK', 'Shipping and delivery', pill('Published', 'green')],
    ['Return an opened bag', 'Returns and refunds', pill('Published', 'green')],
    ['Wholesale pricing for cafes', 'Wholesale', pill('Draft')],
    ['Summer cold brew kit', 'Brewing guides', pill('Archived')],
  ];
  return card({ title: 'Articles', iconName: 'book', right: '<span class="ui-btn dark" style="height:24px">New article</span>', body: `<div class="ui-lines">${rows.map(([title, cat, state]) => line(ico(icon('file')), title, cat, state)).join('')}</div>`, cls: 'wide' });
}

export function portalSettings() {
  const swatch = color => `<span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${color};vertical-align:-3px;margin-right:6px"></span>`;
  const body = `<div class="ui-card-b"><div class="ui-kv"><span>Name</span><b>Tidewell Help</b><span>Address</span><b>help.tidewellcoffee.com</b><span>Brand color</span><b>${swatch('#8a5a2b')}#8A5A2B</b><span>Logo</span><b>tidewell-logo.svg</b><span>Languages</span><b>English, Español, Français</b></div></div><div class="ui-quote">Your domain points here, and the help center is served on it.</div>`;
  return card({ title: 'Help center settings', iconName: 'gear', right: pill('Live', 'green', 'dot'), body });
}

export function languages() {
  const rows = [['English', 'Default · 24 articles', 24], ['Español', '24 articles', 24], ['Français', '18 of 24 articles', 18]];
  const list = rows.map(([name, sub, done]) => `<div style="display:block"><div style="display:flex;justify-content:space-between;align-items:center"><div><b>${name}</b><small>${sub}</small></div>${done === 24 ? pill('Live', 'green', 'dot') : pill('In progress', 'amber')}</div><div class="ui-meter" style="margin-top:8px"><i class="${done === 24 ? 'green' : 'amber'}" style="width:${(done / 24) * 100}%"></i></div></div>`).join('');
  return card({ title: 'Languages', iconName: 'globe', right: '<span class="ui-label">3 live</span>', body: `<div class="ui-lines">${list}</div>` });
}

export function portalSpanish() {
  const articles = [['Envíos', '8 artículos'], ['Devoluciones', '6 artículos'], ['Suscripciones', '9 artículos'], ['Recetas', '12 artículos']];
  return win(`<div class="ui ui-portal"><div class="ui-portal-hero"><b>¿Cómo podemos ayudarte?</b><div class="ui-field">${icon('search', 14)}&nbsp; Buscar en la ayuda</div></div><div class="ui-portal-body" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">${articles.map(([title, count]) => `<div><b>${title}</b><small>${count}</small></div>`).join('')}</div></div>`, { url: 'help.tidewellcoffee.com' });
}

export function searchResults() {
  const results = [
    ['Shipping to Canada and the UK', 'Canada Standard is $14 and takes 5 to 10 business days...'],
    ['How long does shipping take?', 'Standard orders arrive in 4 to 7 business days...'],
    ['Customs and duties', 'What to expect when your order crosses a border...'],
  ];
  const list = results.map(([title, text]) => `<div style="padding:10px 0;border-bottom:1px solid #f0eee8"><b style="font-size:13px;color:var(--brand)">${title}</b><p style="font-size:12px;color:var(--ink-2);margin-top:2px">${text}</p></div>`).join('');
  return win(`<div class="ui" style="padding:16px 20px"><div class="ui-field" style="color:var(--ink)">${icon('search', 14)}&nbsp; canada shipping</div><div style="margin-top:6px">${list}</div><span class="ui-label" style="display:block;margin-top:10px">3 results</span></div>`, { url: 'help.tidewellcoffee.com/search' });
}

export function widgetArticles({ title = 'Tidewell Coffee', sub = 'We usually reply in a few minutes' } = {}) {
  const items = ['Shipping to Canada and the UK', 'Return an opened bag', 'Pause your subscription'];
  return `<div class="ui ui-widget" style="width:290px"><div class="ui-widget-h">${avatar('Tidewell', { color: '#8a5a2b' })}<div><b>${title}</b><small>${sub}</small></div></div><div class="ui-widget-b" style="min-height:0;gap:0"><span class="ui-label" style="margin-bottom:8px">Popular articles</span>${items.map(item => `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 10px;background:#fff;border:1px solid #ecebe6;border-radius:8px;margin-bottom:6px;font-size:12.5px"><span>${item}</span>${icon('arrow', 12)}</div>`).join('')}<span class="ui-btn blue" style="align-self:flex-start;margin-top:8px">${icon('chat', 12)}Start a conversation</span></div></div>`;
}

// ---------- channels ----------

const ALL_CHANNELS = [
  [channelMark('chat'), 'Website chat'],
  [channelMark('email'), 'Email'],
  [channelMark('whatsapp'), 'WhatsApp'],
  [channelMark('instagram'), 'Instagram'],
  [channelMark('messenger'), 'Messenger'],
  [channelMark('telegram'), 'Telegram'],
  [channelMark('line'), 'LINE'],
  [channelMark('tiktok'), 'TikTok'],
  [logo('x'), 'X'],
  [channelMark('sms'), 'SMS'],
  [channelMark('api'), 'API'],
];

// Channels as tiles, including X and the API channel. Pass names to show only some.
// gutter: the space around the grid on a phone, so it never grows wider than the screen.
export function allChannels({ cols = 4, only, gutter = 100 } = {}) {
  const list = only ? ALL_CHANNELS.filter(([, name]) => only.includes(name)) : ALL_CHANNELS;
  return `<div class="ui ui-chans" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr));width:min(${cols * 150}px,calc(100vw - ${gutter}px));margin:0 auto">${list.map(([mark, name]) => `<div class="ui-chan"><span class="lg">${mark}</span><b>${name}</b>${pill('Connected', 'green', 'dot')}</div>`).join('')}</div>`;
}

export function widgetSettings() {
  const swatches = ['#8a5a2b', '#2450ff', '#0b1220', '#0ca678', '#c2255c'];
  const body = `<div class="ui-card-b" style="display:grid;gap:12px;font-size:12.5px"><div><span class="ui-label">Color</span><div style="display:flex;gap:6px;margin-top:6px">${swatches.map((color, index) => `<span style="width:24px;height:24px;border-radius:6px;background:${color};${index === 0 ? 'box-shadow:0 0 0 2px #fff,0 0 0 4px #8a5a2b' : ''}"></span>`).join('')}</div></div><div><span class="ui-label">Greeting</span><div class="ui-field" style="margin-top:6px;color:var(--ink)">Hi! We usually reply in a few minutes.</div></div><div style="display:flex;justify-content:space-between;align-items:center"><span>Position</span><span style="display:flex;gap:5px">${pill('Left')}${pill('Right', 'blue')}</span></div><div style="display:flex;justify-content:space-between;align-items:center"><span>Show popular articles</span><span class="ui-switch on"></span></div><div style="display:flex;justify-content:space-between;align-items:center"><span>Identity check for signed-in users</span><span class="ui-switch on"></span></div></div>`;
  return card({ title: 'Website chat · Appearance', iconName: 'chat', body });
}

export function emailSettings() {
  const body = `<div class="ui-lines">${line(ico(logo('gmail')), 'support@tidewellcoffee.com', 'Signed in with Google', pill('Connected', 'green', 'dot'))}${line(ico(icon('arrow')), 'Forwarding', 'hello@tidewellcoffee.com forwards here', pill('On', 'green'))}${line(ico(icon('server')), 'IMAP and SMTP', 'Or any other mail server', pill('Available'))}${line(ico(icon('mail')), 'Replies come from', 'support@tidewellcoffee.com', '')}</div>`;
  return card({ title: 'Email inbox', iconName: 'mail', body });
}

export function emailThread() {
  return win(thread({
    name: 'Sam Patel',
    ch: 'email',
    badges: [pill('Open', '', 'dot')],
    messages: [
      msgIn('Hi, where do you ship and what does it cost?', 'Sam Patel · Email · to support@'),
      msgOut('We ship from Portland, Oregon to the US, Canada and the UK. Canada Standard is $14 and takes 5 to 10 business days.', 'From support@tidewellcoffee.com'),
    ],
  }), { url: 'app.magpiereply.com/inbox/email' });
}

// Recent webhook deliveries.
export function webhookLog() {
  const rows = [
    ['message_created', 'Conversation 2384, 84 ms'],
    ['conversation_status_changed', 'Resolved, 91 ms'],
    ['contact_updated', 'Maya Chen, 69 ms'],
  ];
  const list = rows.map(([event, sub]) => line('', `<code style="${mono};font-size:12px">${event}</code>`, sub, pill('200', 'green'))).join('');
  return card({ title: 'Webhook deliveries', iconName: 'code', right: '<span class="ui-label">Last hour</span>', body: `<div class="ui-lines">${list}</div>` });
}

// ---------- integrations ----------

export function appsSettings({ connectLinear = false } = {}) {
  const rows = [
    ['stripe', 'Stripe', 'Charges and double payments', pill('Connected', 'green', 'dot')],
    ['linear', 'Linear', 'Known bugs and fix status', connectLinear ? '<span class="ui-btn dark" style="height:24px">Connect</span>' : pill('Connected', 'green', 'dot')],
    ['hubspot', 'HubSpot', 'Company and account owner', pill('Coming')],
    ['shopify', 'Shopify', 'Orders and tracking', pill('Coming')],
  ];
  return card({ title: 'Settings · AI agent · Apps', iconName: 'plug', body: `<div class="ui-lines">${rows.map(([name, title, sub, right]) => line(ico(logo(name)), title, sub, right)).join('')}</div>` });
}

export function connectFlow() {
  const rows = [
    [icon('check'), 'You clicked Connect', 'Settings, AI agent, Apps'],
    [icon('check'), 'Approved on linear.app', "On Linear's own sign-in page"],
    [icon('check'), 'Back in MagpieReply', 'Keys stored encrypted for your team'],
  ];
  const list = rows.map(([mark, title, sub]) => `<div><span class="ui-check ok">${mark}</span><div><b>${title}</b><small>${sub}</small></div><span class="r">${pill('Done', 'green')}</span></div>`).join('');
  return card({ title: 'Connecting Linear', logoName: 'linear', body: `<div class="ui-lines">${list}</div>` });
}

export function connected() {
  const body = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center"><span style="width:40px;height:40px;border-radius:10px;background:#f3f2ee;display:grid;place-items:center;flex:none">${sized('linear', 20)}</span><div><b style="font-size:14px">Linear</b><div class="muted" style="font-size:12px">Ledgerly workspace</div></div><span style="margin-left:auto">${pill('Connected', 'green', 'dot')}</span></div><div class="ui-lines">${line(ico(icon('lock')), 'Keys', 'Encrypted, refreshed before they expire', '')}${line(ico(icon('eye')), 'Access', 'Read-only tools only', '')}</div><div class="ui-card-b" style="padding-top:4px"><span class="ui-btn">Disconnect</span></div>`;
  return card({ title: 'Apps · Linear', iconName: 'plug', body });
}

export function toolAccess() {
  const rows = [
    ['stripe', 'List charges', pill('Read', 'green')],
    ['linear', 'Search issues', pill('Read', 'green')],
    ['stripe', 'Create refund', pill('Never offered', 'dark')],
    ['linear', 'Update issue', pill('Never offered', 'dark')],
  ];
  return card({ title: 'What Magpie can use', iconName: 'shield', body: `<div class="ui-lines">${rows.map(([app, name, right]) => `<div>${ico(logo(app))}<span>${name}</span><span class="r">${right}</span></div>`).join('')}</div>` });
}

// Slack thread created for a conversation (Slack integration from the open source core).
export function slackThread() {
  const msg = (name, color, text, time, bot = false) => `<div style="display:grid;grid-template-columns:32px 1fr;gap:10px;padding:8px 14px">${bot ? `<span class="ui-av" style="background:#2450ff;border-radius:7px">${icon('chat', 16)}</span>` : `<span class="ui-av" style="background:${color};border-radius:7px">${esc(name.split(' ').map(part => part[0]).join(''))}</span>`}<div><div style="display:flex;gap:8px;align-items:baseline"><b>${name}</b>${bot ? pill('APP') : ''}<small style="color:var(--ink-3);font-size:11px">${time}</small></div><div style="font-size:12.5px;margin-top:2px">${text}</div></div></div>`;
  const body = `<div style="padding:6px 0">${msg('MagpieReply', '', '<b>Priya Nair</b> on Website chat: "Third late order this month. I want a manager."', '10:41', true)}<div style="margin-left:56px;border-left:2px solid #ecebe6">${msg('Keren Ito', '#c2255c', 'Hi Priya, I am sorry about this. I am sending a free reship of order #5110 today.', '10:44')}</div></div><div class="ui-quote">Replies in the Slack thread go back to the customer.</div>`;
  return card({ title: '#support-escalations', logoName: 'slack', right: '<span class="ui-label">Slack</span>', body, cls: 'wide' });
}

export function translateCard() {
  const body = `<div class="ui-card-b"><div class="ui-msg in" style="max-width:none;box-shadow:none">¿Hacen envíos a México?</div><div style="display:flex;align-items:center;gap:6px;margin:10px 0 6px">${sized('googletranslate', 14)}<span class="ui-label">Translated</span></div><div class="ui-msg in" style="max-width:none;box-shadow:none;background:#f8f9ff">Do you ship to Mexico?</div></div>`;
  return card({ title: 'Translate message', logoName: 'googletranslate', body });
}

export function dialogflowCard() {
  const body = `<div class="ui-lines">${line(ico(channelMark('chat')), 'Website chat', 'Bot answers first', pill('Connected', 'green', 'dot'))}${line(ico(icon('hand')), 'Handoff', 'Bot passes the chat to your team', pill('On', 'green'))}</div>`;
  return card({ title: 'Dialogflow bot', logoName: 'dialogflow', body });
}

export function dashboardApp() {
  const body = `<div class="ui-card-b" style="font-size:12.5px"><div class="ui-field" style="${mono}">https://admin.tidewell.dev/orders</div><div class="ui-kv" style="margin-top:12px"><span>Customer</span><b>Maya Chen</b><span>Open orders</span><b>FG-10411</b><span>Subscription</span><b>Monthly beans</b></div></div><div class="ui-quote">Your own page in a tab beside every conversation.</div>`;
  return card({ title: 'Dashboard app · Orders', iconName: 'layers', body });
}

// ---------- open source ----------

export function stackServices() {
  const rows = [
    [ico(logo('docker')), 'web', 'Rails app and dashboard', pill('Running', 'green', 'dot')],
    [ico(logo('docker')), 'worker', 'Sidekiq jobs', pill('Running', 'green', 'dot')],
    [ico(logo('postgresql')), 'postgres', 'With pgvector', pill('Healthy', 'green', 'dot')],
    [ico(logo('redis')), 'redis', 'Queues and cache', pill('Healthy', 'green', 'dot')],
  ];
  return card({ title: 'docker compose ps', iconName: 'server', right: '<span class="ui-label">4 services</span>', body: `<div class="ui-lines">${rows.map(([lead, title, sub, right]) => line(lead, `<code style="${mono};font-size:12.5px">${title}</code>`, sub, right)).join('')}</div>` });
}

export function repoFiles() {
  const rows = [
    [icon('layers'), 'app/', 'Inbox, channels, help center, reports'],
    [icon('code'), 'app/javascript/', 'Dashboard, chat widget, help center'],
    [icon('file'), 'docker-compose.production.yaml', 'Builds the image from this repo'],
    [icon('file'), '.env.example', 'Your secrets go here'],
    [icon('file'), 'LICENSE', 'MIT'],
  ];
  return card({ title: 'dev-perceptric/magpiereply', logoName: 'github', right: pill('MIT'), body: `<div class="ui-lines">${rows.map(([mark, name, sub]) => line(ico(mark), `<code style="${mono};font-size:12.5px;word-break:break-all">${name}</code>`, sub)).join('')}</div>` });
}

// ---------- security ----------

export function replyChecks() {
  const rows = [
    ['maya@brightline.io', 'Filled in by code', pill('Verified', 'green')],
    ['Card and phone numbers', 'Masked before Claude reads', pill('Hidden', 'green')],
    ['Trying to trick Magpie', 'Prompt attack check', pill('No', 'green')],
    ['Stripe lookup', 'This customer only', pill('Read only', 'green')],
    ['Every claim found in a source', 'Fact check', pill('Yes', 'green')],
  ];
  const list = rows.map(([title, sub, right]) => `<div><span class="ui-check ok">${icon('check')}</span><div><b>${title}</b><small>${sub}</small></div><span class="r">${right}</span></div>`).join('');
  return card({ title: 'Checks on this reply', iconName: 'shield', right: pill('Passed', 'green'), body: `<div class="ui-lines">${list}</div>` });
}

export function agentControls() {
  const inboxRow = (mark, name, on) => `<div>${ico(mark)}<span>${name}</span><span class="r"><span class="ui-switch ${on ? 'on' : ''}"></span></span></div>`;
  const body = `<div class="ui-card-b"><span class="ui-label">Mode</span><div style="display:flex;gap:6px;margin-top:8px">${pill('Off')}${pill('Draft', 'blue')}${pill('Auto')}</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-size:12.5px"><span>Monthly spending cap</span><span class="ui-field" style="width:84px">$50</span></div></div><div class="ui-lines" style="border-top:1px solid #f0eee8">${inboxRow(channelMark('chat'), 'Website chat', true)}${inboxRow(channelMark('email'), 'Email', true)}${inboxRow(channelMark('whatsapp'), 'WhatsApp', false)}</div>`;
  return card({ title: 'Settings · AI agent', iconName: 'gear', right: '<span class="ui-switch on"></span>', body });
}

export function teamsApart() {
  const rows = [
    ['Tidewell Coffee', '#8a5a2b', 'Help center, 2 websites, Stripe'],
    ['Ledgerly', '#2450ff', 'Help center, 14 files, Stripe, Linear'],
  ];
  const list = rows.map(([name, color, sub]) => `<div>${avatar(name, { color, size: 'sm' })}<div><b>${name}</b><small>${sub}</small></div><span class="r">${pill(`${icon('lock')}Own data`, '')}</span></div>`).join('');
  return card({ title: 'Teams', iconName: 'users', body: `<div class="ui-lines">${list}</div><div class="ui-quote">Each team's Magpie sees only its own conversations, knowledge and apps.</div>` });
}

export function keysCard() {
  const rows = [
    ['stripe', 'Stripe', 'Encrypted · refreshed before it expires'],
    ['linear', 'Linear', 'Encrypted · refreshed before it expires'],
  ];
  return card({ title: 'Stored sign-ins', iconName: 'lock', body: `<div class="ui-lines">${rows.map(([app, name, sub]) => line(ico(logo(app)), name, sub, pill(`${icon('lock')}Encrypted`, 'green'))).join('')}</div>` });
}

// The contact card, with past conversations listed by channel.
export function contactCard() {
  const past = [['whatsapp', 'Charged twice', 'Today'], ['email', 'Wholesale pricing', 'Oct 2'], ['chat', 'Grind size question', 'Sep 14']];
  const body = `<div class="ui-card-b" style="display:flex;gap:12px;align-items:center">${avatar('Maya Chen', { color: '#e8590c', size: 'lg', ch: 'whatsapp' })}<div><b style="font-size:15px">Maya Chen</b><div class="muted" style="font-size:12px">maya.chen@hey.com · Portland, OR</div></div></div><div class="ui-card-b" style="padding-top:0"><div class="ui-kv"><span>Plan</span><b>Monthly beans</b><span>Lifetime value</span><b>$612</b><span>Company</span><b>Fernhill Cafe</b><span>Last order</span><b>FG-10411</b></div></div><div class="ui-lines" style="border-top:1px solid #f0eee8">${past.map(([ch, title, when]) => `<div>${ico(channelMark(ch))}<span>${title}</span><span class="r muted">${when}</span></div>`).join('')}</div>`;
  return card({ title: 'Contact', iconName: 'user', right: pill('VIP', 'dark'), body });
}

// A Linear issue that has been fixed, as Magpie sees it.
export function linearFixed() {
  const body = `<div class="ui-card-b"><div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><span class="ui-label">LED-398</span>${pill('Done', 'green', 'dot')}</div><b style="font-size:14px">CSV export fails</b><div class="ui-kv" style="margin-top:12px"><span>Team</span><b>Platform</b><span>Fixed</span><b>Tuesday</b></div></div><div class="ui-quote">Magpie shares the status, never the issue link or internal comments.</div>`;
  return card({ title: 'Known issue', logoName: 'linear', right: '<span class="ui-label">Linear</span>', body });
}

// Settings, Inboxes, Add inbox: the channel picker, one tile per channel.
export function channelPicker() {
  const tiles = ALL_CHANNELS.map(([mark, name]) => `<div class="ui-chan" style="padding:12px 10px;gap:8px;align-items:flex-start"><span class="lg">${mark}</span><b style="font-size:12.5px">${name}</b></div>`).join('');
  const body = `<div class="ui-card-b"><div class="ui-chans" style="grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px">${tiles}</div></div>`;
  return card({ title: 'Inboxes · Add an inbox', iconName: 'inbox', right: '<span class="ui-label">Pick a channel</span>', body, cls: 'wide' });
}

// A terminal whose long lines wrap on a phone instead of being cut off.
export function term(lines, title) {
  return terminal(lines, title).replace('class="term"', 'class="term" style="width:100%;font-size:12.5px"').replace('<pre>', '<pre style="white-space:pre-wrap;overflow-wrap:anywhere">');
}

// A row of "Coming" chips whose text can wrap on a phone.
export const comingChips = names => `<div class="logo-row" style="justify-content:flex-start">${names.map(name => `<span class="chip soon" style="height:auto;min-height:40px;padding-block:8px">${name}<em>Coming</em></span>`).join('')}</div>`;
