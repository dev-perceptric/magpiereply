import { createHash, createHmac } from 'node:crypto';
import type { PoolClient } from 'pg';
import { sharedAnswers } from '../answers/store.js';
import type { AppsDeps } from '../apps.js';
import type { AppClient } from '../chatwoot.js';
import { decrypt, encrypt } from '../crypto.js';
import { inTransaction, type Db } from '../db.js';
import { lookupTools } from '../lookups/index.js';
import { CartesiaError, isGone, type AgentBody, type CartesiaClient, type Removable } from './cartesia.js';
import { compileAgent, forTest, messagesOnly, type CompiledAgent } from './compile.js';
import type { VoiceDraft } from './settings.js';
import { callsLimited, findAgent, listAgents, listNumbers, removeLater, setNumberAgent, type VoiceAgent } from './store.js';
import { cartesiaTool, type ToolName } from './tools.js';
import type { Voice } from './voices.js';

// Keeps each voice agent in Cartesia the same as here: one agent that answers calls, and a private copy for tests.

export interface VoiceDeps {
  db: Db;
  encryptionKey: string;
  publicUrl: string;
  client: CartesiaClient;
  voices: () => Promise<Voice[]>;
  // Accounts that may use voice without a plan. Every call costs money, and nothing limits theirs.
  accounts: 'all' | number[];
  apps?: AppsDeps;
  appClientFor?: (botToken: string) => AppClient;
  verificationEmails?: boolean;
  // Queues a finished call for the inbox.
  enqueueCall?: (callId: number) => Promise<void>;
}

const DESCRIPTION = 'Made by MagpieReply. Change it there, because the next publish replaces what’s here.';
const EVENTS_KEY = 'events';
// Matches "Document not found."; leaves "Voice not found." alone.
const MISSING = /(document|folder|dictionary|tool|webhook).*not found/i;
const isMissing = (error: unknown): boolean => error instanceof CartesiaError && MISSING.test(error.message);

const hashOf = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// What Cartesia sends with each tool request, so nobody else can use the tools. Made from the service's own key.
export const toolSecret = (encryptionKey: string): string => createHmac('sha256', Buffer.from(encryptionKey, 'base64')).update('voice-tools').digest('hex');
export const eventsUrl = (publicUrl: string): string => new URL('/voice/events', publicUrl).toString();

type Lock = Pick<PoolClient, 'query'>;
const lock = (client: Lock, name: string) => client.query('select pg_advisory_xact_lock(hashtext($1))', [`voice ${name}`]);

interface SharedRow {
  key: string;
  cartesia_id: string;
  hash: string;
}

// The call tools and the call-ended webhook, made once and updated when their wording or address changes.
async function shared(deps: VoiceDeps, tools: ToolName[]): Promise<{ toolIds: string[]; eventsId: string }> {
  return inTransaction(deps.db, async db => {
    await lock(db, 'shared');
    const rows = (await db.query<SharedRow>('select key, cartesia_id, hash from agent.voice_shared')).rows;
    const have = new Map(rows.map(row => [row.key, row]));
    const save = (key: string, id: string, hash: string, secret: string | null) =>
      db.query(
        `insert into agent.voice_shared (key, cartesia_id, hash, secret_enc) values ($1, $2, $3, $4)
         on conflict (key) do update set cartesia_id = excluded.cartesia_id, hash = excluded.hash, secret_enc = excluded.secret_enc`,
        [key, id, hash, secret],
      );

    const toolIds: string[] = [];
    for (const name of tools) {
      const tool = cartesiaTool(name, deps.publicUrl, toolSecret(deps.encryptionKey));
      const old = have.get(`tool:${name}`);
      const hash = hashOf(tool);
      let id = old?.cartesia_id;
      if (!id) ({ id } = await deps.client.createTool(tool));
      else if (old?.hash !== hash) await deps.client.updateTool(id, tool);
      if (old?.hash !== hash) await save(`tool:${name}`, id, hash, null);
      toolIds.push(id);
    }

    const url = eventsUrl(deps.publicUrl);
    const events = have.get(EVENTS_KEY);
    if (events?.hash === url) return { toolIds, eventsId: events.cartesia_id };
    const made = await deps.client.createWebhook('MagpieReply calls', url);
    await save(EVENTS_KEY, made.id, url, encrypt(made.secret, deps.encryptionKey));
    return { toolIds, eventsId: made.id };
  });
}

export async function eventsSecret(deps: Pick<VoiceDeps, 'db' | 'encryptionKey'>): Promise<string | null> {
  const row = (await deps.db.query<{ secret_enc: string }>('select secret_enc from agent.voice_shared where key = $1', [EVENTS_KEY])).rows[0];
  return row ? decrypt(row.secret_enc, deps.encryptionKey) : null;
}

type ObjectKind = Exclude<Removable, 'agent'>;

// Makes what one agent points to and remembers it. `unused` lists what no longer belongs to it.
async function objectsOf(db: Db, agentId: number) {
  const rows = (await db.query<{ kind: ObjectKind; key: string; cartesia_id: string }>('select kind, key, cartesia_id from agent.voice_objects where voice_agent_id = $1', [agentId])).rows;
  const used = new Set<string>();
  return {
    async ensure(kind: ObjectKind, key: string, make: () => Promise<{ id: string }>): Promise<string> {
      used.add(`${kind} ${key}`);
      const old = rows.find(row => row.kind === kind && row.key === key);
      if (old) return old.cartesia_id;
      const { id } = await make();
      await db.query('insert into agent.voice_objects (voice_agent_id, kind, key, cartesia_id) values ($1, $2, $3, $4)', [agentId, kind, key, id]);
      rows.push({ kind, key, cartesia_id: id });
      return id;
    },
    unused: () => rows.filter(row => !used.has(`${row.kind} ${row.key}`)),
  };
}

async function bodyFor(deps: VoiceDeps, agentId: number, compiled: CompiledAgent) {
  const { toolIds, eventsId } = await shared(deps, compiled.tools);
  const objects = await objectsOf(deps.db, agentId);
  const label = `${compiled.name} · MagpieReply`;
  const dictionary = compiled.pronunciations.length
    ? await objects.ensure('dictionary', hashOf(compiled.pronunciations), () => deps.client.createDictionary(label, compiled.pronunciations))
    : null;
  const documents: string[] = [];
  if (compiled.documents.length) {
    const folder = await objects.ensure('folder', 'content', () => deps.client.createFolder(label));
    for (const document of compiled.documents) {
      documents.push(await objects.ensure('document', hashOf([folder, document]), () => deps.client.createDocument(folder, document.name, document.text)));
    }
  }
  const { audio, ...config } = compiled.config;
  const body: AgentBody = {
    name: compiled.name,
    description: DESCRIPTION,
    config: {
      ...config,
      audio: { ...audio, output: { ...audio.output, pronunciation_dictionary_id: dictionary } },
      tools: toolIds.map(id => ({ id })),
      knowledge_base_documents: documents.map(id => ({ id })),
      event_webhook_id: eventsId,
      initiation_webhook_id: null,
    },
  };
  return { body, objects };
}

const COLUMNS = { live: 'cartesia_agent_id', test: 'cartesia_test_id' } as const;

async function push(deps: VoiceDeps, agent: VoiceAgent, draft: VoiceDraft, copy: keyof typeof COLUMNS): Promise<string> {
  const lookups = deps.apps ? await lookupTools(deps.apps, agent.teamId, 'call') : [];
  const compiled = compileAgent(draft, lookups, draft.shared_answers ? await sharedAnswers(deps.db, agent.teamId) : []);
  const limited = copy === 'live' && (await callsLimited(deps.db, agent.teamId));
  const { body, objects } = await bodyFor(deps, agent.id, copy === 'test' ? forTest(compiled) : limited ? messagesOnly(compiled) : compiled);
  const column = COLUMNS[copy];
  const row = (await deps.db.query<{ id: string | null }>(`select ${column} as id from agent.voice_agents where id = $1`, [agent.id])).rows[0];
  if (!row) throw new CartesiaError('That agent was deleted.', 404);

  let id = row.id;
  if (id) {
    // Someone deleted it in Cartesia, so it's made again below.
    await deps.client.updateAgent(id, body).catch(error => {
      if (isMissing(error) || !isGone(error)) throw error;
      id = null;
    });
  }
  if (!id) {
    ({ id } = await deps.client.createAgent(body));
    await deps.db.query(`update agent.voice_agents set ${column} = $2 where id = $1`, [agent.id, id]);
    // Its phone numbers still point at the one that's gone.
    if (copy === 'live') {
      for (const number of await listNumbers(deps.db, agent.teamId)) {
        if (number.agentId === agent.id) await deps.client.assignNumber(number.cartesiaId, id);
      }
    }
  }
  if (copy === 'live') await deps.db.query('update agent.voice_agents set limited = $2 where id = $1', [agent.id, limited]);
  // The live copy says what the agent needs. Documents only an old version used can go. A limited agent uses none, and
  // needs them again soon.
  if (copy === 'live' && !limited) {
    for (const old of objects.unused()) {
      await removeLater(deps.db, old.kind, old.cartesia_id);
      await deps.db.query('delete from agent.voice_objects where voice_agent_id = $1 and kind = $2 and key = $3', [agent.id, old.kind, old.key]);
    }
  }
  return id;
}

// A push holds one database connection while it uses others, and the pool has 10. More at once could take them all and
// wait for each other forever.
const MAX_PUSHES = 3;
let pushing = 0;
const waitingToPush: Array<() => void> = [];

async function whenFree<T>(work: () => Promise<T>): Promise<T> {
  if (pushing < MAX_PUSHES) pushing += 1;
  else await new Promise<void>(resolve => waitingToPush.push(resolve));
  try {
    return await work();
  } finally {
    // The next one takes over this place.
    const next = waitingToPush.shift();
    if (next) next();
    else pushing -= 1;
  }
}

// One push at a time for each agent, with the settings as they are once it's this push's turn. `save` runs before the
// next push reads them.
async function pushSafely(
  deps: VoiceDeps,
  { id, teamId }: VoiceAgent,
  copy: keyof typeof COLUMNS,
  draftOf: (agent: VoiceAgent) => VoiceDraft,
  save?: (held: Lock, draft: VoiceDraft) => Promise<unknown>,
): Promise<string> {
  return whenFree(() =>
    inTransaction(deps.db, async held => {
      await lock(held, `agent ${id}`);
      const agent = await findAgent(deps.db, teamId, id);
      if (!agent) throw new CartesiaError('That agent was deleted.', 404);
      const draft = draftOf(agent);
      const cartesiaId = await pushAgain(deps, agent, draft, copy);
      await save?.(held, draft);
      return cartesiaId;
    }),
  );
}

// When Cartesia lost something the agent points to, it's all made again once.
async function pushAgain(deps: VoiceDeps, agent: VoiceAgent, draft: VoiceDraft, copy: keyof typeof COLUMNS): Promise<string> {
  try {
    return await push(deps, agent, draft, copy);
  } catch (error) {
    if (!isMissing(error)) throw error;
    const said = (error as Error).message.toLowerCase();
    // Every agent uses these, so they're only made again when they're what's missing.
    if (said.includes('tool')) await deps.db.query("delete from agent.voice_shared where key like 'tool:%'");
    else if (said.includes('webhook')) await deps.db.query('delete from agent.voice_shared where key = $1', [EVENTS_KEY]);
    else await deps.db.query('delete from agent.voice_objects where voice_agent_id = $1', [agent.id]);
    return push(deps, agent, draft, copy);
  }
}

// Deletes what nothing uses any more. Whatever fails stays listed for the next time.
export async function sweepRemovals(deps: Pick<VoiceDeps, 'db' | 'client'>): Promise<void> {
  // Agents before what they point to, and documents before the folder they're in.
  const rows = (
    await deps.db.query<{ kind: Removable; cartesia_id: string }>(
      "select kind, cartesia_id from agent.voice_removals order by array_position(array['agent', 'document', 'dictionary', 'folder'], kind) limit 100",
    )
  ).rows;
  for (const row of rows) {
    try {
      await deps.client.remove(row.kind, row.cartesia_id);
      await deps.db.query('delete from agent.voice_removals where cartesia_id = $1', [row.cartesia_id]);
    } catch (error) {
      console.error(`[voice] unused ${row.kind} not removed:`, (error as Error).message);
    }
  }
}

// Sends the draft to the agent that answers calls. The next call uses it.
export async function publishAgent(deps: VoiceDeps, agent: VoiceAgent): Promise<VoiceAgent> {
  await pushSafely(
    deps,
    agent,
    'live',
    current => current.draft,
    (held, draft) => held.query('update agent.voice_agents set live = $2, published_at = now() where id = $1', [agent.id, JSON.stringify(draft)]),
  );
  await sweepRemovals(deps);
  return (await findAgent(deps.db, agent.teamId, agent.id)) ?? agent;
}

// Adds one answer to what the agent knows, live right away, without publishing the team's other edits.
export async function teachAgent(deps: VoiceDeps, agent: VoiceAgent, item: VoiceDraft['content'][number]): Promise<void> {
  // Added to what's there when it's saved, so an edit made meanwhile stays.
  const added = (column: string) => `jsonb_set(${column}, '{content}', jsonb_build_array($2::jsonb) || coalesce(${column}->'content', '[]'))`;
  const save = (db: Lock) =>
    db.query(`update agent.voice_agents set draft = ${added('draft')}, live = ${added('live')}, updated_at = now() where id = $1`, [agent.id, JSON.stringify(item)]);
  if (!agent.live) await save(deps.db);
  else await pushSafely(deps, agent, 'live', ({ live, draft }) => ({ ...(live ?? draft), content: [item, ...(live ?? draft).content] }), save);
}

// Sends what's published again: with the team's newest answers, or to start or stop limiting calls.
export async function refreshAgent(deps: VoiceDeps, agent: VoiceAgent): Promise<void> {
  if (agent.live) await pushSafely(deps, agent, 'live', current => current.live ?? current.draft);
}

// Sends the team's newest shared answers to its published agents. Edits that aren't published stay that way.
export async function refreshAnswers(deps: VoiceDeps, teamId: number): Promise<void> {
  for (const agent of await listAgents(deps.db, teamId)) {
    if (agent.live?.shared_answers) await refreshAgent(deps, agent);
  }
}

// Puts the draft on the private test copy and opens one browser call to it. Callers keep hearing the last publish.
export async function openTestCall(deps: VoiceDeps, agent: VoiceAgent): Promise<{ url: string; token: string; call_id: string }> {
  return deps.client.createSession(await pushSafely(deps, agent, 'test', current => current.draft));
}

export async function deleteAgent(deps: VoiceDeps, agent: VoiceAgent): Promise<void> {
  for (const number of await listNumbers(deps.db, agent.teamId)) {
    if (number.agentId !== agent.id) continue;
    await deps.client.assignNumber(number.cartesiaId, null);
    await setNumberAgent(deps.db, number.id, null);
  }
  await inTransaction(deps.db, async db => {
    await db.query(
      `insert into agent.voice_removals (kind, cartesia_id)
       select kind, cartesia_id from agent.voice_objects where voice_agent_id = $1
       union select 'agent', cartesia_agent_id from agent.voice_agents where id = $1 and cartesia_agent_id is not null
       union select 'agent', cartesia_test_id from agent.voice_agents where id = $1 and cartesia_test_id is not null
       on conflict do nothing`,
      [agent.id],
    );
    await db.query('delete from agent.voice_agents where id = $1', [agent.id]);
  });
  await sweepRemovals(deps);
}
