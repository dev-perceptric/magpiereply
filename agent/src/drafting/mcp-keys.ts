import { hashHookId, newHookId } from '../crypto.js';
import type { Db } from '../db.js';
import { DRAFTING_LOCK } from './limits.js';

// Keys a team gives its own AI apps to reach the MCP server (src/mcp-server.ts). Only the hash of a key is stored.

export const MCP_KEY_LIMIT = 5;
export const MCP_KEY_DAYS = [30, 90, 365] as const;
export const DEFAULT_MCP_KEY_DAYS = 90;
// read only reads the setup. suggest can also leave changes for a person to review.
export const MCP_ACCESS = ['read', 'suggest'] as const;
export type McpAccess = (typeof MCP_ACCESS)[number];
export const MCP_CALLS_PER_MINUTE = 60;
const SECRET_PREFIX = 'mr_mcp_';
// Anything else can't be a key, so it's refused without asking the database.
const SECRET_SHAPE = /^mr_mcp_[A-Za-z0-9_-]{43}$/;

export type McpKey = {
  id: number;
  name: string;
  access: McpAccess;
  created_by: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
};
interface KeyRow {
  id: string;
  name: string;
  access: McpAccess;
  created_by: string | null;
  created_at: Date;
  last_used_at: Date | null;
  expires_at: Date;
}

const COLUMNS = 'id, name, access, created_by, created_at, last_used_at, expires_at';
const toKey = (row: KeyRow): McpKey => ({
  id: Number(row.id),
  name: row.name,
  access: row.access,
  created_by: row.created_by,
  created_at: row.created_at.toISOString(),
  last_used_at: row.last_used_at?.toISOString() ?? null,
  expires_at: row.expires_at.toISOString(),
});

// Makes a key under the team's drafting lock, so parallel requests can't pass the limit. The secret is returned here
// and never again.
export async function createMcpKey(
  db: Db,
  teamId: number,
  input: { name: string; by: string | null; days?: number; access?: McpAccess },
): Promise<{ key: McpKey; secret: string } | 'full'> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1, $2)', [DRAFTING_LOCK, teamId]);
    const active = await client.query<{ n: number }>(
      'select count(*)::int as n from agent.mcp_keys where team_id = $1 and revoked_at is null',
      [teamId],
    );
    if (active.rows[0]!.n >= MCP_KEY_LIMIT) {
      await client.query('rollback');
      return 'full';
    }
    const secret = SECRET_PREFIX + newHookId();
    const inserted = await client.query<KeyRow>(
      `insert into agent.mcp_keys (team_id, name, key_hash, created_by, access, expires_at)
       values ($1, $2, $3, $4, $5, now() + make_interval(days => $6)) returning ${COLUMNS}`,
      [teamId, input.name, hashHookId(secret), input.by, input.access ?? 'suggest', input.days ?? DEFAULT_MCP_KEY_DAYS],
    );
    await client.query('commit');
    return { key: toKey(inserted.rows[0]!), secret };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

// The team's keys, newest first. An expired one stays until someone revokes it, so the team sees why an app stopped.
export async function listMcpKeys(db: Db, teamId: number): Promise<McpKey[]> {
  const result = await db.query<KeyRow>(
    `select ${COLUMNS} from agent.mcp_keys where team_id = $1 and revoked_at is null order by id desc limit $2`,
    [teamId, MCP_KEY_LIMIT],
  );
  return result.rows.map(toKey);
}

export async function revokeMcpKey(db: Db, teamId: number, keyId: number, by: string | null = null): Promise<boolean> {
  const result = await db.query('update agent.mcp_keys set revoked_at = now(), revoked_by = $3 where team_id = $1 and id = $2 and revoked_at is null', [
    teamId,
    keyId,
    by,
  ]);
  return result.rowCount === 1;
}

export type McpCaller = { teamId: number; accountId: number; keyId: number; keyName: string; access: McpAccess };

// Whose key this is, or null for an unknown, revoked or expired one. Counts the call in the same step, so parallel
// requests can't pass the limit together.
export async function teamForMcpKey(db: Db, secret: string): Promise<McpCaller | 'busy' | null> {
  if (!SECRET_SHAPE.test(secret)) return null;
  const found = await db.query<{ id: string; name: string; team_id: string; account_id: string; access: McpAccess; window_calls: number }>(
    `update agent.mcp_keys k set
       last_used_at = now(),
       window_calls = case when k.window_started_at < now() - interval '1 minute' then 1 else k.window_calls + 1 end,
       window_started_at = case when k.window_started_at < now() - interval '1 minute' then now() else k.window_started_at end
     from agent.teams t
     where t.id = k.team_id and k.key_hash = $1 and k.revoked_at is null and k.expires_at > now()
     returning k.id, k.name, k.team_id, t.account_id, k.access, k.window_calls`,
    [hashHookId(secret)],
  );
  const row = found.rows[0];
  if (!row) return null;
  if (row.window_calls > MCP_CALLS_PER_MINUTE) return 'busy';
  return { teamId: Number(row.team_id), accountId: Number(row.account_id), keyId: Number(row.id), keyName: row.name, access: row.access };
}
