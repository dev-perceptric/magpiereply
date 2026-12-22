import { hashHookId, newHookId } from '../crypto.js';
import type { Db } from '../db.js';
import { DRAFTING_LOCK } from './limits.js';

// Keys a team gives its own AI apps to reach the MCP server (src/mcp-server.ts). Only the hash of a key is stored.

export const MCP_KEY_LIMIT = 5;
const SECRET_PREFIX = 'mr_mcp_';

export type McpKey = { id: number; name: string; created_at: string; last_used_at: string | null };
interface KeyRow {
  id: string;
  name: string;
  created_at: Date;
  last_used_at: Date | null;
}

const COLUMNS = 'id, name, created_at, last_used_at';
const toKey = (row: KeyRow): McpKey => ({
  id: Number(row.id),
  name: row.name,
  created_at: row.created_at.toISOString(),
  last_used_at: row.last_used_at?.toISOString() ?? null,
});

// Makes a key under the team's drafting lock, so parallel requests can't pass the limit. The secret is returned here
// and never again.
export async function createMcpKey(
  db: Db,
  teamId: number,
  input: { name: string; by: string | null },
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
      `insert into agent.mcp_keys (team_id, name, key_hash, created_by) values ($1, $2, $3, $4) returning ${COLUMNS}`,
      [teamId, input.name, hashHookId(secret), input.by],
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

// The team's active keys, newest first.
export async function listMcpKeys(db: Db, teamId: number): Promise<McpKey[]> {
  const result = await db.query<KeyRow>(
    `select ${COLUMNS} from agent.mcp_keys where team_id = $1 and revoked_at is null order by id desc limit $2`,
    [teamId, MCP_KEY_LIMIT],
  );
  return result.rows.map(toKey);
}

export async function revokeMcpKey(db: Db, teamId: number, keyId: number): Promise<boolean> {
  const result = await db.query('update agent.mcp_keys set revoked_at = now() where team_id = $1 and id = $2 and revoked_at is null', [
    teamId,
    keyId,
  ]);
  return result.rowCount === 1;
}

export type McpCaller = { teamId: number; accountId: number; keyId: number; keyName: string };

// Whose key this is, or null for an unknown or revoked one. Notes the use at most once a minute.
export async function teamForMcpKey(db: Db, secret: string): Promise<McpCaller | null> {
  const found = await db.query<{ id: string; name: string; team_id: string; account_id: string }>(
    `select k.id, k.name, k.team_id, t.account_id from agent.mcp_keys k join agent.teams t on t.id = k.team_id
     where k.key_hash = $1 and k.revoked_at is null`,
    [hashHookId(secret)],
  );
  const row = found.rows[0];
  if (!row) return null;
  await db.query(
    "update agent.mcp_keys set last_used_at = now() where id = $1 and (last_used_at is null or last_used_at < now() - interval '1 minute')",
    [row.id],
  );
  return { teamId: Number(row.team_id), accountId: Number(row.account_id), keyId: Number(row.id), keyName: row.name };
}
