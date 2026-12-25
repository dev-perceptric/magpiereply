import { z } from 'zod';
import type { AppsDeps } from '../apps.js';
import { decrypt, encrypt } from '../crypto.js';
import { checkPublic, resolveAll } from '../imports/public-fetch.js';
import { fieldsOf, onlyForEmail, pick, type Field } from './fields.js';

// A team's own API as a lookup: one GET address with the customer's verified email in it, and the parts of the answer
// Magpie may read.

export const EMAIL_PLACEHOLDER = '{{verified_email}}';
export const MAX_CONNECTORS = 10;
const TIMEOUT_MS = 10_000;
const MAX_ANSWER_BYTES = 1_000_000;
const EXAMPLE_EMAIL = 'customer@example.com';
// Headers the request itself sets.
const RESERVED_HEADERS = ['host', 'content-length', 'connection', 'transfer-encoding', 'accept', 'cookie'];

// Something the admin can fix. Its message reaches them; the customer only hears that the lookup didn't work.
export class ConnectorError extends Error {}

export function addressFor(url: string, email: string): URL {
  return new URL(url.replaceAll(EMAIL_PLACEHOLDER, encodeURIComponent(email)));
}

function urlProblem(value: string): string | null {
  if (!value.includes(EMAIL_PLACEHOLDER)) return `Put ${EMAIL_PLACEHOLDER} in the address, so each lookup is for one customer.`;
  // A stand-in the parser leaves as it is, to see which part of the address the email lands in.
  const marker = 'verifiedemail';
  const marked = value.replaceAll(EMAIL_PLACEHOLDER, marker);
  if (!URL.canParse(marked)) return 'Enter a full address, like https://api.example.com/customers?email={{verified_email}}';
  const url = new URL(marked);
  if (url.protocol !== 'https:' || url.port !== '') return 'The address must start with https and use the standard port.';
  if (url.username || url.password) return 'Put the key in the sign-in field, not in the address.';
  if (url.host.includes(marker) || url.hash.includes(marker)) return `${EMAIL_PLACEHOLDER} belongs in the path or after the question mark.`;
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

export const ConnectorBody = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(60),
    purpose: z.string().trim().min(1, 'Enter what this connector is for.').max(300),
    url: Address,
    auth: Auth,
    fields: z.array(Path).min(1, 'Pick at least one field for Magpie to read.').max(100),
    email_field: Path.nullish(),
    enabled: z.boolean().default(true),
  })
  .strict();
export type ConnectorInput = z.infer<typeof ConnectorBody>;

export const TestBody = z.object({ id: z.number().int().positive().nullish(), url: Address, auth: Auth, email: z.email('Enter the email of one of your customers.') }).strict();

interface Row {
  id: string;
  name: string;
  purpose: string;
  url: string;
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
  url: string;
  // The key itself never goes back out.
  auth: { kind: Row['auth_kind']; header: string | null; saved: boolean };
  fields: string[];
  email_field: string | null;
  enabled: boolean;
  last_error: string | null;
}

function connectorJson(row: Row): CustomConnector {
  return {
    id: Number(row.id),
    name: row.name,
    purpose: row.purpose,
    url: row.url,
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
  return found.rows.map(connectorJson);
}

// The key to save or test with: the one typed now, or the saved one. A saved key only ever goes to the site it was
// saved for, so changing the address can't send it somewhere else.
function keyFor(deps: AppsDeps, input: Pick<ConnectorInput, 'url' | 'auth'>, saved: Row | null): string | null {
  if (input.auth.kind === 'none') return null;
  if (input.auth.value) return input.auth.value;
  if (!saved?.auth_value_enc) throw new ConnectorError('Enter the key.');
  if (addressFor(saved.url, EXAMPLE_EMAIL).origin !== addressFor(input.url, EXAMPLE_EMAIL).origin) {
    throw new ConnectorError('The address is on a different site now. Enter the key again.');
  }
  return decrypt(saved.auth_value_enc, deps.encryptionKey);
}

export async function createConnector(deps: AppsDeps, teamId: number, input: ConnectorInput): Promise<CustomConnector> {
  const key = keyFor(deps, input, null);
  const saved = await deps.db.query<Row>(
    `insert into agent.custom_connectors (team_id, name, purpose, url, auth_kind, auth_header, auth_value_enc, fields, email_field, enabled)
     select $1::bigint, $2, $3, $4, $5, $6, $7, $8::text[], $9, $10
     where (select count(*) from agent.custom_connectors where team_id = $1::bigint) < $11 returning *`,
    [teamId, ...columns(deps, input, key), MAX_CONNECTORS],
  );
  if (!saved.rows[0]) throw new ConnectorError(`You can have ${MAX_CONNECTORS} custom connectors.`);
  return connectorJson(saved.rows[0]);
}

export async function updateConnector(deps: AppsDeps, teamId: number, id: number, input: ConnectorInput): Promise<CustomConnector | null> {
  const before = await rowFor(deps, teamId, id);
  if (!before) return null;
  const key = keyFor(deps, input, before);
  const saved = await deps.db.query<Row>(
    `update agent.custom_connectors set name = $3, purpose = $4, url = $5, auth_kind = $6, auth_header = $7, auth_value_enc = $8,
       fields = $9, email_field = $10, enabled = $11, last_error = null, updated_at = now()
     where team_id = $1 and id = $2 returning *`,
    [teamId, id, ...columns(deps, input, key)],
  );
  return saved.rows[0] ? connectorJson(saved.rows[0]) : null;
}

function columns(deps: AppsDeps, input: ConnectorInput, key: string | null): unknown[] {
  const header = input.auth.kind === 'header' ? input.auth.header : null;
  const keyEnc = key === null ? null : encrypt(key, deps.encryptionKey);
  return [input.name, input.purpose, input.url, input.auth.kind, header, keyEnc, [...new Set(input.fields)], input.email_field ?? null, input.enabled];
}

export async function setConnectorEnabled(deps: AppsDeps, teamId: number, id: number, enabled: boolean): Promise<CustomConnector | null> {
  const saved = await deps.db.query<Row>('update agent.custom_connectors set enabled = $3, updated_at = now() where team_id = $1 and id = $2 returning *', [teamId, id, enabled]);
  return saved.rows[0] ? connectorJson(saved.rows[0]) : null;
}

export async function removeConnector(deps: AppsDeps, teamId: number, id: number): Promise<boolean> {
  const removed = await deps.db.query('delete from agent.custom_connectors where team_id = $1 and id = $2', [teamId, id]);
  return (removed.rowCount ?? 0) > 0;
}

async function readLimited(response: Response): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_ANSWER_BYTES) throw new ConnectorError('The API sent more than 1 MB. Use an address that answers with one customer.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// The API's answer for one customer. Undefined when it says there is no such record (404).
async function ask(deps: AppsDeps, url: URL, auth: { kind: Row['auth_kind']; header?: string | null }, key: string | null): Promise<unknown> {
  await checkPublic(url, deps.lookupHost ?? resolveAll).catch(() => {
    throw new ConnectorError("That address can't be reached. It must be a public https site.");
  });
  const headers: Record<string, string> = { accept: 'application/json' };
  if (key !== null && auth.kind === 'bearer') headers.authorization = `Bearer ${key}`;
  if (key !== null && auth.kind === 'header') headers[auth.header!] = key;
  let status: number;
  let text: string;
  try {
    // Redirects aren't followed: one could carry the key and the email to another site.
    const response = await (deps.fetch ?? fetch)(url.toString(), { headers, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
    status = response.status;
    text = await readLimited(response);
  } catch (error) {
    if (error instanceof ConnectorError) throw error;
    throw new ConnectorError("The API didn't answer in time.");
  }
  if (status === 404) return undefined;
  if (status === 401 || status === 403) throw new ConnectorError(`The API refused the key (${status}).`);
  if (status < 200 || status > 299) throw new ConnectorError(`The API answered with an error (${status}).`);
  try {
    return JSON.parse(text);
  } catch {
    throw new ConnectorError("The API's answer isn't JSON.");
  }
}

// A test from the editor, before anything is saved: what the API answers for one customer.
export async function testConnector(deps: AppsDeps, teamId: number, input: z.infer<typeof TestBody>): Promise<Field[]> {
  const saved = input.id ? await rowFor(deps, teamId, input.id) : null;
  const answer = await ask(deps, addressFor(input.url, input.email), input.auth, keyFor(deps, input, saved));
  if (answer === undefined) throw new ConnectorError('The API has no record for that email. Try another customer.');
  const fields = fieldsOf(answer, input.email);
  if (fields.length === 0) throw new ConnectorError('The answer has no fields to read. Try another customer.');
  return fields;
}

export interface ConnectorTool {
  id: number;
  name: string;
  purpose: string;
}

export async function enabledConnectors(deps: AppsDeps, teamId: number): Promise<ConnectorTool[]> {
  const found = await deps.db.query<{ id: string; name: string; purpose: string }>(
    'select id, name, purpose from agent.custom_connectors where team_id = $1 and enabled order by id',
    [teamId],
  );
  return found.rows.map(row => ({ ...row, id: Number(row.id) }));
}

// One lookup in a conversation: the picked fields of this customer's record, or null when there is none.
export async function runConnector(deps: AppsDeps, teamId: number, id: number, email: string): Promise<unknown> {
  const row = await rowFor(deps, teamId, id);
  if (!row?.enabled) throw new ConnectorError('This connector is off.');
  let problem: string | null = null;
  try {
    const key = row.auth_value_enc ? decrypt(row.auth_value_enc, deps.encryptionKey) : null;
    const answer = await ask(deps, addressFor(row.url, email), { kind: row.auth_kind, header: row.auth_header }, key);
    const theirs = row.email_field ? onlyForEmail(answer, row.email_field, email) : answer;
    return pick(theirs, row.fields) ?? null;
  } catch (error) {
    if (error instanceof ConnectorError) problem = error.message;
    throw error;
  } finally {
    // The Connectors page shows the last problem until a lookup works again.
    if (problem !== row.last_error) await deps.db.query('update agent.custom_connectors set last_error = $2 where id = $1', [row.id, problem]);
  }
}
