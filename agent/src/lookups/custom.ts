import { z } from 'zod';
import type { AppsDeps } from '../apps.js';
import { decrypt, encrypt } from '../crypto.js';
import { checkPublic, resolveAll } from '../imports/public-fetch.js';
import { soundsLike } from './alike.js';
import { fieldsOf, onlyForEmail, pick, type Field } from './fields.js';
import { EMAIL, EMAIL_PLACEHOLDER, fill, fillBody, hasBrokenPlaceholder, InputBody, MAX_INPUTS, placeholdersIn, readValues, type ConnectorInputField, type Values } from './inputs.js';

// A team's own API: one address, with the customer's verified email and any details they gave filled in. A GET reads a
// record, and the team picks the parts of the answer Magpie may read. Anything else changes something, so it only runs
// once a person approved it (actions/change.ts).

export const MAX_CONNECTORS = 30;
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
const TIMEOUT_MS = 10_000;
const MAX_ANSWER_BYTES = 1_000_000;
// Headers the request itself sets.
const RESERVED_HEADERS = ['host', 'content-length', 'content-type', 'connection', 'transfer-encoding', 'accept', 'cookie'];

// Something the admin can fix. Its message reaches them; the customer only hears that the lookup didn't work.
export class ConnectorError extends Error {}
// The request may have gone through, or not.
export class UnsureError extends ConnectorError {}

export function addressFor(url: string, values: Values): URL {
  return new URL(fill(url, values, encodeURIComponent));
}

function urlProblem(value: string): string | null {
  if (hasBrokenPlaceholder(value)) return 'Use small letters, numbers and _ in placeholders, like {{order_number}}.';
  // A stand-in the parser leaves as it is, to see which part of the address each value lands in.
  const marker = 'filledinvalue';
  const marked = fill(value, {}, () => marker);
  if (!URL.canParse(marked)) return 'Enter a full address, like https://api.example.com/customers?email={{verified_email}}';
  const url = new URL(marked);
  if (url.protocol !== 'https:' || url.port !== '') return 'The address must start with https and use the standard port.';
  if (url.username || url.password) return 'Put the key in the sign-in field, not in the address.';
  if (url.host.includes(marker) || url.hash.includes(marker)) return 'Placeholders belong in the path or after the question mark.';
  return null;
}

const Address = z.string().trim().max(1000).superRefine((value, ctx) => {
  const message = urlProblem(value);
  if (message) ctx.addIssue({ code: 'custom', message });
});
const Path = z.string().min(1).max(300);
const Auth = z
  .object({
    kind: z.enum(['none', 'bearer', 'header']),
    header: z.string().trim().regex(/^[A-Za-z0-9-]{1,64}$/, 'Enter a header name, like X-Api-Key.').nullish(),
    // Left out to keep the saved one.
    value: z.string().trim().max(2000).regex(/^[\x20-\x7e]*$/, 'The key has a character that can\'t be sent.').nullish(),
  })
  .superRefine((auth, ctx) => {
    if (auth.kind !== 'header') return;
    if (!auth.header) ctx.addIssue({ code: 'custom', message: 'Enter the header name.' });
    else if (RESERVED_HEADERS.includes(auth.header.toLowerCase())) ctx.addIssue({ code: 'custom', message: 'That header can\'t be used for a key.' });
  });

const Inputs = z.array(InputBody).max(MAX_INPUTS, `A connector can ask for ${MAX_INPUTS} details.`).default([]);

interface Request {
  url: string;
  body?: string | null;
  inputs: ConnectorInputField[];
}

function inputsProblem({ url, body, inputs }: Request): string | null {
  const used = placeholdersIn(`${url} ${body ?? ''}`).filter(name => name !== EMAIL);
  const missing = used.find(name => !inputs.some(input => input.name === name));
  if (missing) return `Describe {{${missing}}}, so Magpie knows what to ask for.`;
  const unused = inputs.find(input => !used.includes(input.name));
  return unused ? `{{${unused.name}}} isn't in the address or the body.` : null;
}

// A number someone types can be anyone's, so the answer has to prove whose record it is.
const canBeGuessed = (inputs: ConnectorInputField[]): boolean => inputs.some(input => input.kind !== 'date');

function readProblem(connector: Request & { fields: string[]; email_field?: string | null }): string | null {
  if (canBeGuessed(connector.inputs)) {
    if (!connector.email_field) return "Pick the field with the customer's email. Without it, someone could read another customer's record by guessing.";
  } else if (!placeholdersIn(connector.url).includes(EMAIL)) {
    return `Put ${EMAIL_PLACEHOLDER} in the address, so each lookup is for one customer.`;
  }
  return connector.fields.length === 0 ? 'Pick at least one field for Magpie to read.' : null;
}

function changeProblem({ body, done_message: doneMessage }: { body?: string | null; done_message?: string | null }): string | null {
  if (body) {
    if (hasBrokenPlaceholder(body)) return 'Use small letters, numbers and _ in placeholders, like {{order_number}}.';
    try {
      JSON.parse(body);
    } catch {
      return 'The body must be JSON, with placeholders inside quotes.';
    }
  }
  return doneMessage ? null : "Write what the customer hears once it's done.";
}

export const ConnectorBody = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(60),
    purpose: z.string().trim().min(1, 'Enter what this connector is for.').max(300),
    method: z.enum(METHODS).default('GET'),
    url: Address,
    auth: Auth,
    inputs: Inputs,
    body: z.string().trim().max(5000).nullish(),
    done_message: z.string().trim().max(1000).nullish(),
    approver_team_id: z.number().int().positive().nullish(),
    fields: z.array(Path).max(100).default([]),
    email_field: Path.nullish(),
    enabled: z.boolean().default(true),
  })
  .strict()
  .superRefine((connector, ctx) => {
    const message = inputsProblem(connector) ?? (connector.method === 'GET' ? readProblem(connector) : changeProblem(connector));
    if (message) ctx.addIssue({ code: 'custom', message });
  });
export type ConnectorInput = z.infer<typeof ConnectorBody>;

// Only lookups are tested: testing a change would make it.
export const TestBody = z
  .object({
    id: z.number().int().positive().nullish(),
    url: Address,
    auth: Auth,
    inputs: Inputs,
    values: z.record(z.string(), z.string()).default({}),
    email: z.email('Enter the email of one of your customers.'),
  })
  .strict()
  .superRefine((test, ctx) => {
    const needsEmail = !canBeGuessed(test.inputs) && !placeholdersIn(test.url).includes(EMAIL);
    const message = needsEmail ? `Put ${EMAIL_PLACEHOLDER} in the address, so each lookup is for one customer.` : inputsProblem(test);
    if (message) ctx.addIssue({ code: 'custom', message });
  });

interface Row {
  id: string;
  name: string;
  purpose: string;
  method: (typeof METHODS)[number];
  url: string;
  inputs: ConnectorInputField[];
  body: string | null;
  done_message: string | null;
  approver_team_id: string | null;
  auth_kind: 'none' | 'bearer' | 'header';
  auth_header: string | null;
  auth_value_enc: string | null;
  fields: string[];
  email_field: string | null;
  enabled: boolean;
  last_error: string | null;
}

export interface CustomConnector {
  id: number;
  name: string;
  purpose: string;
  method: Row['method'];
  url: string;
  inputs: ConnectorInputField[];
  body: string | null;
  done_message: string | null;
  approver_team_id: number | null;
  // The key itself never goes back out.
  auth: { kind: Row['auth_kind']; header: string | null; saved: boolean };
  fields: string[];
  email_field: string | null;
  enabled: boolean;
  last_error: string | null;
  // Another connector Magpie could easily take for this one.
  sounds_like: string | null;
}

function connectorJson(row: Row): Omit<CustomConnector, 'sounds_like'> {
  return {
    id: Number(row.id),
    name: row.name,
    purpose: row.purpose,
    method: row.method,
    url: row.url,
    inputs: row.inputs,
    body: row.body,
    done_message: row.done_message,
    approver_team_id: row.approver_team_id === null ? null : Number(row.approver_team_id),
    auth: { kind: row.auth_kind, header: row.auth_header, saved: row.auth_value_enc !== null },
    fields: row.fields,
    email_field: row.email_field,
    enabled: row.enabled,
    last_error: row.last_error,
  };
}

async function rowFor(deps: AppsDeps, teamId: number, id: number): Promise<Row | null> {
  const found = await deps.db.query<Row>('select * from agent.custom_connectors where team_id = $1 and id = $2', [teamId, id]);
  return found.rows[0] ?? null;
}

export async function listConnectors(deps: AppsDeps, teamId: number): Promise<CustomConnector[]> {
  const found = await deps.db.query<Row>('select * from agent.custom_connectors where team_id = $1 order by id', [teamId]);
  const connectors = found.rows.map(connectorJson);
  const alike = soundsLike(connectors);
  return connectors.map(connector => ({ ...connector, sounds_like: alike.get(connector.id) ?? null }));
}

async function connectorFor(deps: AppsDeps, teamId: number, id: string): Promise<CustomConnector> {
  return (await listConnectors(deps, teamId)).find(connector => connector.id === Number(id))!;
}

// The key to save or test with: the one typed now, or the saved one. A saved key only ever goes to the site it was
// saved for, so changing the address can't send it somewhere else.
function keyFor(deps: AppsDeps, input: Pick<ConnectorInput, 'url' | 'auth'>, saved: Row | null): string | null {
  if (input.auth.kind === 'none') return null;
  if (input.auth.value) return input.auth.value;
  if (!saved?.auth_value_enc) throw new ConnectorError('Enter the key.');
  if (addressFor(saved.url, {}).origin !== addressFor(input.url, {}).origin) {
    throw new ConnectorError('The address is on a different site now. Enter the key again.');
  }
  return decrypt(saved.auth_value_enc, deps.encryptionKey);
}

export async function createConnector(deps: AppsDeps, teamId: number, input: ConnectorInput): Promise<CustomConnector> {
  const key = keyFor(deps, input, null);
  const saved = await deps.db.query<Row>(
    `insert into agent.custom_connectors (team_id, name, purpose, url, auth_kind, auth_header, auth_value_enc, fields, email_field, enabled,
       method, inputs, body, done_message, approver_team_id)
     select $1::bigint, $2, $3, $4, $5, $6, $7, $8::text[], $9, $10, $11, $12::jsonb, $13, $14, $15::bigint
     where (select count(*) from agent.custom_connectors where team_id = $1::bigint) < $16 returning *`,
    [teamId, ...columns(deps, input, key), MAX_CONNECTORS],
  );
  if (!saved.rows[0]) throw new ConnectorError(`You can have ${MAX_CONNECTORS} custom connectors.`);
  return connectorFor(deps, teamId, saved.rows[0].id);
}

export async function updateConnector(deps: AppsDeps, teamId: number, id: number, input: ConnectorInput): Promise<CustomConnector | null> {
  const before = await rowFor(deps, teamId, id);
  if (!before) return null;
  const key = keyFor(deps, input, before);
  const saved = await deps.db.query<Row>(
    `update agent.custom_connectors set name = $3, purpose = $4, url = $5, auth_kind = $6, auth_header = $7, auth_value_enc = $8,
       fields = $9, email_field = $10, enabled = $11, method = $12, inputs = $13, body = $14, done_message = $15,
       approver_team_id = $16, last_error = null, updated_at = now()
     where team_id = $1 and id = $2 returning *`,
    [teamId, id, ...columns(deps, input, key)],
  );
  return saved.rows[0] ? connectorFor(deps, teamId, saved.rows[0].id) : null;
}

function columns(deps: AppsDeps, input: ConnectorInput, key: string | null): unknown[] {
  const header = input.auth.kind === 'header' ? input.auth.header : null;
  const keyEnc = key === null ? null : encrypt(key, deps.encryptionKey);
  const isRead = input.method === 'GET';
  return [
    input.name,
    input.purpose,
    input.url,
    input.auth.kind,
    header,
    keyEnc,
    isRead ? [...new Set(input.fields)] : [],
    (isRead && input.email_field) || null,
    input.enabled,
    input.method,
    JSON.stringify(input.inputs),
    isRead ? null : input.body || null,
    isRead ? null : input.done_message,
    isRead ? null : (input.approver_team_id ?? null),
  ];
}

export async function setConnectorEnabled(deps: AppsDeps, teamId: number, id: number, enabled: boolean): Promise<CustomConnector | null> {
  const saved = await deps.db.query<Row>('update agent.custom_connectors set enabled = $3, updated_at = now() where team_id = $1 and id = $2 returning *', [teamId, id, enabled]);
  return saved.rows[0] ? connectorFor(deps, teamId, saved.rows[0].id) : null;
}

export async function removeConnector(deps: AppsDeps, teamId: number, id: number): Promise<boolean> {
  const removed = await deps.db.query('delete from agent.custom_connectors where team_id = $1 and id = $2', [teamId, id]);
  return (removed.rowCount ?? 0) > 0;
}

export async function readLimited(response: Response): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_ANSWER_BYTES) throw new ConnectorError('The API sent more than 1 MB. Use an address that answers with one customer.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

type SignIn = { kind: Row['auth_kind']; header?: string | null };

async function send(deps: AppsDeps, url: URL, auth: SignIn, key: string | null, init: RequestInit = {}): Promise<{ status: number; text: string }> {
  await checkPublic(url, deps.lookupHost ?? resolveAll).catch(() => {
    throw new ConnectorError("That address can't be reached. It must be a public https site.");
  });
  const headers: Record<string, string> = { accept: 'application/json', ...(init.headers as Record<string, string>) };
  if (key !== null && auth.kind === 'bearer') headers.authorization = `Bearer ${key}`;
  if (key !== null && auth.kind === 'header') headers[auth.header!] = key;
  try {
    // Redirects aren't followed: one could carry the key and the email to another site.
    const response = await (deps.fetch ?? fetch)(url.toString(), { ...init, headers, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
    return { status: response.status, text: await readLimited(response) };
  } catch (error) {
    if (error instanceof ConnectorError) throw error;
    throw new UnsureError("The API didn't answer in time.");
  }
}

function checkStatus(status: number): void {
  if (status === 401 || status === 403) throw new ConnectorError(`The API refused the key (${status}).`);
  if (status >= 500) throw new UnsureError(`The API answered with an error (${status}).`);
  if (status < 200 || status > 299) throw new ConnectorError(`The API answered with an error (${status}).`);
}

// The API's answer for one customer. Undefined when it says there is no such record (404).
async function ask(deps: AppsDeps, url: URL, auth: SignIn, key: string | null): Promise<unknown> {
  const { status, text } = await send(deps, url, auth, key);
  if (status === 404) return undefined;
  checkStatus(status);
  try {
    return JSON.parse(text);
  } catch {
    throw new ConnectorError("The API's answer isn't JSON.");
  }
}

// A test from the editor, before anything is saved: what the API answers for one customer.
export async function testConnector(deps: AppsDeps, teamId: number, input: z.infer<typeof TestBody>): Promise<Field[]> {
  const saved = input.id ? await rowFor(deps, teamId, input.id) : null;
  const read = readValues(input.inputs, input.values);
  if ('ask' in read) throw new ConnectorError('Fill in an example for each detail.');
  const url = addressFor(input.url, { ...read.values, [EMAIL]: input.email });
  const answer = await ask(deps, url, input.auth, keyFor(deps, input, saved));
  if (answer === undefined) throw new ConnectorError('The API has no record for that customer. Try another one.');
  const fields = fieldsOf(answer, input.email);
  if (fields.length === 0) throw new ConnectorError('The answer has no fields to read. Try another customer.');
  return fields;
}

export type ConnectorTool = Pick<CustomConnector, 'id' | 'name' | 'purpose' | 'method' | 'inputs' | 'done_message' | 'approver_team_id'>;

export async function enabledConnectors(deps: AppsDeps, teamId: number): Promise<ConnectorTool[]> {
  const found = await deps.db.query<Row>('select * from agent.custom_connectors where team_id = $1 and enabled order by id', [teamId]);
  return found.rows.map(connectorJson);
}

async function enabledRow(deps: AppsDeps, teamId: number, id: number): Promise<Row> {
  const row = await rowFor(deps, teamId, id);
  if (!row?.enabled) throw new ConnectorError('This connector is off.');
  return row;
}

// Runs one request. The Connectors page shows the last problem until one works again.
async function noting<T>(deps: AppsDeps, row: Row, work: (auth: SignIn, key: string | null) => Promise<T>): Promise<T> {
  let problem: string | null = null;
  try {
    return await work({ kind: row.auth_kind, header: row.auth_header }, row.auth_value_enc ? decrypt(row.auth_value_enc, deps.encryptionKey) : null);
  } catch (error) {
    if (error instanceof ConnectorError) problem = error.message;
    throw error;
  } finally {
    if (problem !== row.last_error) await deps.db.query('update agent.custom_connectors set last_error = $2 where id = $1', [row.id, problem]);
  }
}

// One lookup in a conversation: the picked fields of this customer's record, or null when there is none.
export async function runConnector(deps: AppsDeps, teamId: number, id: number, values: Values): Promise<unknown> {
  const row = await enabledRow(deps, teamId, id);
  if (row.method !== 'GET') throw new ConnectorError('This connector changes something, so it needs an approval.');
  return noting(deps, row, async (auth, key) => {
    const answer = await ask(deps, addressFor(row.url, values), auth, key);
    const theirs = row.email_field ? onlyForEmail(answer, row.email_field, values[EMAIL]!) : answer;
    return pick(theirs, row.fields) ?? null;
  });
}

export interface ChangeRequest {
  method: string;
  url: string;
  body: string | null;
}

// Exactly what a change would send, without the key.
export async function changeRequest(deps: AppsDeps, teamId: number, id: number, values: Values): Promise<ChangeRequest> {
  const row = await enabledRow(deps, teamId, id);
  return { method: row.method, url: addressFor(row.url, values).toString(), body: row.body && fillBody(row.body, values, row.inputs) };
}

// Makes an approved change. The idempotency key lets an API that knows it ignore a second try.
export async function sendChange(deps: AppsDeps, teamId: number, id: number, request: ChangeRequest, idempotencyKey: string): Promise<void> {
  const row = await enabledRow(deps, teamId, id);
  await noting(deps, row, async (auth, key) => {
    const headers = { 'idempotency-key': idempotencyKey, ...(request.body ? { 'content-type': 'application/json' } : {}) };
    const { status } = await send(deps, new URL(request.url), auth, key, { method: request.method, headers, body: request.body });
    checkStatus(status);
  });
}
