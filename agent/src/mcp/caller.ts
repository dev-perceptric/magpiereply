import type { Db } from '../db.js';
import { findTeamId } from '../repo.js';

// Who is calling the MCP server, what they may do and which accounts they may do it in.

export const SCOPES = ['magpie:read', 'magpie:suggest', 'magpie:manage'] as const;
export type Scope = (typeof SCOPES)[number];

export interface McpAccount {
  id: number;
  name: string;
}

export interface McpCaller {
  // A team's own key, or a person who signed in from their AI app.
  kind: 'key' | 'oauth';
  // Signs the changes they suggest.
  name: string;
  scopes: Scope[];
  accounts: McpAccount[];
  // The person's token, to act in the app as them. A key has none.
  token: string | null;
}

// A sentence the caller can act on, sent as a tool error.
export class ToolError extends Error {}

// The account to work on. Never guesses between several, so a change can't land on the wrong one.
export function pickAccount(caller: McpCaller, accountId?: number): McpAccount {
  if (accountId !== undefined) {
    const chosen = caller.accounts.find(account => account.id === accountId);
    if (!chosen) throw new ToolError(`You can't manage account ${accountId} with this connection.`);
    return chosen;
  }
  const [only, ...others] = caller.accounts;
  if (!only) throw new ToolError("You don't manage any accounts yet.");
  if (others.length > 0) {
    const choices = caller.accounts.map(account => `${account.id} (${account.name})`).join(', ');
    throw new ToolError(`Choose an account with account_id. You manage: ${choices}.`);
  }
  return only;
}

export async function teamIdFor(db: Db, account: McpAccount): Promise<number> {
  const teamId = await findTeamId(db, account.id);
  if (teamId === null) throw new ToolError("Magpie isn't connected to this account yet. Add a website or a chat widget first.");
  return teamId;
}
