import type { AppsDeps } from './apps.js';

// Composio holds the sign-ins of apps we have no direct connection to (HubSpot first) and runs their tools for us.
// This file is the only one that talks to it, so a Composio app can move to a connection of our own later.
// API reference: https://docs.composio.dev/reference/api-reference (v3.1).

const API = 'https://backend.composio.dev/api/v3.1';
const TIMEOUT_MS = 15_000;

export class ComposioError extends Error {}

// How Composio tells one team's accounts from another's.
export function composioUser(teamId: number): string {
  return `team_${teamId}`;
}

async function request<T>(deps: AppsDeps, method: string, path: string, body?: unknown): Promise<T> {
  const key = deps.env.COMPOSIO_API_KEY;
  if (!key) throw new ComposioError('COMPOSIO_API_KEY is not set.');
  let response: Response;
  try {
    response = await (deps.fetch ?? fetch)(`${API}${path}`, {
      method,
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ComposioError(`Composio didn't answer: ${(error as Error).name}`);
  }
  if (method === 'DELETE' && response.status === 404) return {} as T;
  if (!response.ok) throw new ComposioError(`Composio answered ${response.status}.`);
  return ((await response.json().catch(() => null)) ?? {}) as T;
}

// The page where an admin signs in to the app. Composio sends them back to callbackUrl.
export async function createSignIn(deps: AppsDeps, teamId: number, authConfigId: string, callbackUrl: string): Promise<{ url: string; accountId: string }> {
  const answer = await request<{ redirect_url?: string; connected_account_id?: string }>(deps, 'POST', '/connected_accounts/link', {
    auth_config_id: authConfigId,
    user_id: composioUser(teamId),
    callback_url: callbackUrl,
  });
  if (!answer.redirect_url || !answer.connected_account_id) throw new ComposioError('Composio gave no sign-in page.');
  return { url: answer.redirect_url, accountId: answer.connected_account_id };
}

export async function isActive(deps: AppsDeps, accountId: string): Promise<boolean> {
  const account = await request<{ status?: string; is_disabled?: boolean }>(deps, 'GET', `/connected_accounts/${encodeURIComponent(accountId)}`);
  return account.status === 'ACTIVE' && account.is_disabled !== true;
}

export async function removeAccount(deps: AppsDeps, accountId: string): Promise<void> {
  await request(deps, 'DELETE', `/connected_accounts/${encodeURIComponent(accountId)}`);
}

// Runs one of the app's tools on the team's account and returns its data.
export async function runTool(
  deps: AppsDeps,
  account: { teamId: number; accountId: string },
  tool: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const answer = await request<{ successful?: boolean; data?: unknown }>(deps, 'POST', `/tools/execute/${tool}`, {
    user_id: composioUser(account.teamId),
    connected_account_id: account.accountId,
    arguments: args,
  });
  if (answer.successful !== true) throw new ComposioError(`${tool} failed.`);
  return answer.data !== null && typeof answer.data === 'object' ? (answer.data as Record<string, unknown>) : {};
}
