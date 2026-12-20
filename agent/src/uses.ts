import type { Db } from './db.js';
import { solvedSql } from './overview.js';

export const USE_KINDS = ['guidance', 'rule', 'procedure', 'source', 'tool'] as const;
export type UseKind = (typeof USE_KINDS)[number];

export const STATS_DAYS = 28;

export type ItemStat = { used: number; solved: number | null; handed_off: number | null };

export function isUseKind(value: string): value is UseKind {
  return (USE_KINDS as readonly string[]).includes(value);
}

// What one customer turn used. Each distinct (kind, item) is one row.
export async function recordUses(
  db: Db,
  teamId: number,
  conversationId: number,
  uses: Array<{ kind: UseKind; itemId: string }>,
): Promise<void> {
  const distinct = [...new Map(uses.map(use => [`${use.kind}:${use.itemId}`, use])).values()];
  if (distinct.length === 0) return;
  await db.query(
    `insert into agent.item_uses (team_id, conversation_id, kind, item_id)
     select $1, $2, kind, item_id from unnest($3::text[], $4::text[]) as u (kind, item_id)`,
    [teamId, conversationId, distinct.map(use => use.kind), distinct.map(use => use.itemId)],
  );
}

const percent = (part: number, whole: number): number => Math.round((part / whole) * 100);

// Per item: the conversations that used it, and how many of those Magpie solved or handed off.
export async function itemStats(db: Db, teamId: number, kind: UseKind, days = STATS_DAYS): Promise<Record<string, ItemStat>> {
  const result = await db.query<{ item_id: string; used: number; solved: number; handed_off: number }>(
    `select u.item_id,
            count(distinct u.conversation_id)::int as used,
            count(distinct u.conversation_id) filter (where ${solvedSql('c.')})::int as solved,
            count(distinct u.conversation_id) filter (where c.handed_off)::int as handed_off
       from agent.item_uses u
       left join agent.conversations c on c.team_id = u.team_id and c.conversation_id = u.conversation_id
      where u.team_id = $1 and u.kind = $2 and u.used_at > now() - make_interval(days => $3)
      group by u.item_id`,
    [teamId, kind, days],
  );
  return Object.fromEntries(
    result.rows.map(row => [
      row.item_id,
      {
        used: row.used,
        solved: row.used === 0 ? null : percent(row.solved, row.used),
        handed_off: row.used === 0 ? null : percent(row.handed_off, row.used),
      },
    ]),
  );
}
