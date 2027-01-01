// Turns the app's API description (swagger/swagger.json) into the reference at /developers/api/.
import { readFileSync } from 'node:fs';
import { esc } from '../../kit.mjs';

const spec = JSON.parse(readFileSync(new URL('../../../../swagger/swagger.json', import.meta.url), 'utf8'));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

// Left out: what a customer's token can't reach, and what this app has no route for.
const LEFT_OUT = [
  /^\/platform\//, // needs a Super Admin token
  /^\/survey\//, // a web page
  /^\/accounts\//, // a copy of the messages endpoint with a wrong address
  /\/audit_logs$/,
  /\/reporting_events$/,
  /\/reports\/conversations\/$/, // the same address as the one without the slash, which covers both below
];
const PAID_UPSTREAM_FIELDS = ['sla_policy_id'];

// The groups, in the order people usually need them: [title, tag in the API description, what it's for]
const GROUPS = [
  ['Profile', 'Profile', 'The person the token belongs to, and the accounts they can use.'],
  ['Conversations', 'Conversations', 'Find, open and update conversations.'],
  ['Messages', 'Messages', 'Read a conversation, reply to it or add a private note.'],
  ['Assignments', 'Conversation Assignments', 'Give a conversation to a teammate or a team.'],
  ['Contacts', 'Contacts', 'The people who write to you.'],
  ['Contact labels', 'Contact Labels', 'Labels on a contact.'],
  ['Inboxes', 'Inboxes', 'Your channels, and the teammates who work in each one.'],
  ['Agents', 'Agents', 'The teammates in your account.'],
  ['Teams', 'Teams', 'Groups of teammates.'],
  ['Labels', 'Labels', 'The labels your account uses.'],
  ['Canned responses', 'Canned Responses', 'Saved answers your teammates can insert.'],
  ['Custom attributes', 'Custom Attributes', 'Your own fields for contacts and conversations.'],
  ['Custom filters', 'Custom Filters', 'Saved filters for conversations, contacts and reports.'],
  ['Automation rules', 'Automation Rule', 'Work that runs on its own when something happens.'],
  ['Campaigns', 'Campaigns', 'Messages you start yourself.'],
  ['Help center', 'Help Center', 'Your help centers, with their categories and articles.'],
  ['Webhooks', 'Webhooks', 'Addresses on your server that hear about new events.'],
  ['Integrations', 'Integrations', 'Other apps connected to your account.'],
  ['Bots', 'Account AgentBots', 'Bots you run yourself, which answer through the API.'],
  ['Reports', 'Reports', 'Numbers about your conversations and your team.'],
  ['Account', 'Account', 'The settings of your account.'],
  ['Client API: inbox', 'Inbox API', 'Build your own chat window. These calls take no token. They use the inbox identifier from an API channel.'],
  ['Client API: contacts', 'Contacts API', 'The customer using your own chat window.'],
  ['Client API: conversations', 'Conversations API', "That customer's conversations."],
  ['Client API: messages', 'Messages API', 'The messages in those conversations.'],
];

const TEXTS = {
  newConversation: 'Opens a conversation. Send <code>source_id</code>, or send <code>contact_id</code> and <code>inbox_id</code> together.',
  inboxCreation: 'Creates an inbox for a channel. You can have more than one of each kind.',
  updateAgentBot: 'Connects a bot to an inbox. Send <code>null</code> to remove the one it has.',
  'update-agents-in-inbox': 'Sets who works in an inbox. Anyone you leave out is removed.',
  'update-agents-in-team': 'Sets who is in a team. Anyone you leave out is removed.',
};

// Fields the API description leaves without a word about them.
const FIELDS = {
  inbox_id: 'The ID of an inbox',
  team_id: 'The ID of a team',
  labels: 'Names of labels',
  page: 'The page of results you want',
  payload: 'The rules to filter by',
  channel: 'The kind of channel and its settings',
  profile: 'The details to change',
  campaign: 'The details of the campaign',
};

const resolve = node => (node?.$ref ? node.$ref.split('/').slice(1).reduce((value, key) => value[key], spec) : node);

// Small fixes to wording that comes from the API description.
const tidy = text =>
  text
    .split(/\n\s*\n/)[0]
    .trim()
    .replace(/agent ?bots/gi, 'bots')
    .replace(/agent ?bot/gi, 'bot')
    .replace(/\ban (bot|user)\b/gi, 'a $1')
    .replace(/\ba automation/gi, 'an automation')
    .replace(/\b(an?|the) (.+) details$/i, 'the details of $1 $2')
    .replace("it's attachments", 'its attachments')
    .replace('an Team', 'a team')
    .replace(' (bot, Captain::Assistant)', '')
    .replace(/Requires an account administrator and API access enabled for the account\./, 'Only an administrator can use this.')
    .replace(/Note that this API would overwrite.*/, 'This replaces the labels that are there, so send the full list.')
    .replace(/(?<=\S )(Accounts?|Agents?|Contacts?|Inbox|Inboxes|Teams?|Conversations?|Canned Responses?|Integrations?|Hook|Details|Attributes|List)\b/g, word => word.toLowerCase());
const sentence = text => {
  const [first, ...rest] = tidy(text).split(' ');
  return [first, ...rest.map(word => (/^[A-Z][a-z]+$/.test(word) && word !== 'WhatsApp' ? word.toLowerCase() : word))].join(' ');
};
const marked = text => esc(tidy(text)).replace(/`([^`]+)`/g, '<code>$1</code>');

function typeOf(schema) {
  const { type, items, enum: choices, oneOf, anyOf } = schema;
  if (type === 'array') return `list of ${typeOf(resolve(items) || {})}s`.replace(/(choice|object|string|integer|number)ss$/, '$1s');
  if (oneOf || anyOf) return [...new Set((oneOf || anyOf).map(option => typeOf(resolve(option))))].join(' or ');
  return choices ? 'choice' : Array.isArray(type) ? type.join(' or ') : type || 'object';
}

// Fields inside a list or an object get a row of their own, like payload[].attribute_key.
function rowsOf(fields, prefix = '') {
  return Object.entries(fields).flatMap(([name, schema]) => {
    const isList = schema.type === 'array';
    const inside = rowsOf(fieldsOf(isList ? schema.items : schema), `${prefix}${name}${isList ? '[]' : ''}.`);
    return [{ name: prefix + name, schema, text: schema.description || FIELDS[name], isRequired: schema.isRequired }, ...inside];
  });
}

// Every field of a body, with the ones from allOf and oneOf joined in.
function fieldsOf(node) {
  const schema = resolve(node) || {};
  const parts = [...(schema.allOf || []), ...(schema.oneOf || []), ...(schema.anyOf || [])].map(fieldsOf);
  const fields = Object.assign({}, ...parts);
  for (const [name, value] of Object.entries(schema.properties || {})) {
    if (!PAID_UPSTREAM_FIELDS.includes(name)) fields[name] = { ...resolve(value), isRequired: (schema.required || []).includes(name) };
  }
  return fields;
}

function table(title, rows) {
  if (!rows.length) return '';
  const body = rows
    .map(({ name, schema, text, isRequired }) => {
      const choices = schema.enum ? ` One of ${schema.enum.map(value => `<code>${esc(String(value))}</code>`).join(', ')}.` : '';
      const words = text ? marked(text).replace(/([^.?!:])$/, '$1.') : '';
      return `<tr><td><code>${esc(name)}</code>${isRequired ? '<small>Required</small>' : ''}</td><td>${typeOf(schema)}</td><td>${words}${choices}</td></tr>`;
    })
    .join('');
  return `<h4>${title}</h4><div class="tw"><table><thead><tr><th>Name</th><th>Type</th><th>What it is</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function operation(path, method, details, shared) {
  const parameters = [...shared, ...(details.parameters || [])].map(resolve);
  const inPlace = place => parameters.filter(item => item.in === place).map(item => ({ name: item.name, schema: resolve(item.schema) || {}, text: item.description || FIELDS[item.name], isRequired: item.required && place !== 'path' }));
  const content = Object.entries(resolve(details.requestBody)?.content || {})[0];
  const bodyFields = content ? rowsOf(fieldsOf(content[1].schema)) : [];
  const takesBotToken = (details.security || []).some(item => item.agentBotBearerAuth);
  const answers = Object.entries(details.responses || {}).map(([status, answer]) => `<li><code>${status}</code> ${esc(resolve(answer).description || '')}</li>`).join('');
  const text = TEXTS[details.operationId] || marked(details.description || details.summary);
  return `<details class="op" id="${method}-${path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}"><summary><b class="m ${method}">${method.toUpperCase()}</b><code>${path.replaceAll('/', '/<wbr>')}</code><span>${esc(sentence(details.summary))}</span></summary><div><p>${text}</p>${takesBotToken ? '<p>A bot token works here too.</p>' : ''}${table('In the address', inPlace('path'))}${table('After the question mark', inPlace('query'))}${table(content?.[0] === 'multipart/form-data' ? 'Form fields' : 'Body', bodyFields)}<h4>Answers</h4><ul>${answers}</ul></div></details>`;
}

const operations = Object.entries(spec.paths)
  .filter(([path]) => !LEFT_OUT.some(pattern => pattern.test(path)))
  .flatMap(([path, item]) => METHODS.filter(method => item[method]).map(method => ({ path, method, details: item[method], shared: item.parameters || [] })));

// One address answers two questions, and "type" picks which.
const metrics = operations.find(({ path }) => path.endsWith('/reports/conversations'));
metrics.details = { ...metrics.details, summary: 'Conversation metrics for the account or one agent', description: 'Open, unattended and unassigned conversations right now. Use `type` to ask about the whole account or about agents.' };
metrics.shared = [
  ...metrics.shared.filter(item => item.name !== 'type'),
  { in: 'query', name: 'type', required: true, schema: { type: 'string', enum: ['account', 'agent'] }, description: 'What to report on' },
  { in: 'query', name: 'user_id', schema: { type: 'string' }, description: 'With agent, the ID of one agent' },
];
metrics.details.parameters = [];

const known = new Set(GROUPS.map(([, tag]) => tag));
const unplaced = operations.filter(({ details }) => !known.has(details.tags[0]));
if (unplaced.length) throw new Error(`Add a group in _api.mjs for: ${unplaced.map(({ path }) => path).join(', ')}`);

export const apiGroups = GROUPS.map(([title, tag, text]) => ({
  id: title.toLowerCase().replace(/[^a-z]+/g, '-'),
  title,
  html: `<p>${text}</p>${operations.filter(({ details }) => details.tags[0] === tag).map(({ path, method, details, shared }) => operation(path, method, details, shared)).join('')}`,
}));
