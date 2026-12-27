import { accessFor, AppError, connectWithKey, isKeyProvider, KEY_PROVIDERS, markSignInLost, PROVIDERS, takesAddress, type AppsDeps, type KeyProvider } from '../apps.js';
import { publicFetch, resolveAll } from '../imports/public-fetch.js';
import { calcom } from './calcom.js';
import { ConnectorError, readLimited } from './custom.js';
import { MissingDetail } from './inputs.js';
import { statuspage } from './statuspage.js';

// Apps an admin connects with a key from the app's own settings, or with the address of a public page. Each reads a few
// things for the verified customer.

export interface KeyAppLookup {
  title: string;
  description: string;
  // Left out when it needs nothing from the customer.
  input_schema?: object;
  // Not about one customer, so someone who isn't signed in gets it too.
  for_everyone?: true;
}

export interface KeyApp {
  lookups: Record<string, KeyAppLookup>;
  // Reads something small, to see that the key works.
  check(get: GetJson): Promise<unknown>;
  // The answer for this customer: null when there is no record, or what to ask first.
  run(get: GetJson, lookup: string, email: string, details: Record<string, unknown>): Promise<unknown>;
}

// For an app read at a public address, the url is only the path.
export type GetJson = (url: string, headers?: Record<string, string>) => Promise<any>;
class KeyRefused extends Error {}

const KEY_APPS: Record<KeyProvider, KeyApp> = { calcom, statuspage };
const TIMEOUT_MS = 10_000;

function addressGetter(deps: AppsDeps, address: string): GetJson {
  return async path => {
    const response = await publicFetch(deps.fetch ?? fetch, new URL(path, address).toString(), { headers: { accept: 'application/json' } }, deps.lookupHost ?? resolveAll);
    if (!response.ok) throw new Error(`answered ${response.status}`);
    return JSON.parse(await readLimited(response));
  };
}

// 'status.acme.com/history' becomes 'https://status.acme.com'.
function siteOf(address: string): string {
  const withScheme = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  return URL.canParse(withScheme) ? `https://${new URL(withScheme).host}` : '';
}

function getterFor(deps: AppsDeps, provider: KeyProvider, key: string): GetJson {
  if (takesAddress(provider)) return addressGetter(deps, key);
  return async (url, headers = {}) => {
    const response = await (deps.fetch ?? fetch)(url, {
      headers: { accept: 'application/json', authorization: `Bearer ${key}`, ...headers },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) throw new KeyRefused();
    if (!response.ok) throw new Error(`answered ${response.status}`);
    return response.json();
  };
}

// Tries the key before it's saved.
export async function connectKeyApp(deps: AppsDeps, teamId: number, provider: KeyProvider, given: string): Promise<void> {
  const key = takesAddress(provider) ? siteOf(given) : given;
  const { name } = PROVIDERS[provider];
  try {
    await KEY_APPS[provider].check(getterFor(deps, provider, key));
  } catch (error) {
    if (takesAddress(provider)) throw new AppError("There's no status page we can read at that address. Check it and try again.");
    throw new AppError(error instanceof KeyRefused ? `${name} refused that key. Check it and try again.` : `${name} didn't answer. Try again.`);
  }
  await connectWithKey(deps, teamId, provider, key);
}

export async function keyAppTools(deps: AppsDeps, teamId: number): Promise<Array<KeyAppLookup & { key: string }>> {
  const found = await deps.db.query<{ provider: string }>(
    "select provider from agent.connections where team_id = $1 and provider = any($2) and status = 'connected' order by provider",
    [teamId, KEY_PROVIDERS],
  );
  return found.rows.flatMap(({ provider }) => Object.entries(KEY_APPS[provider as KeyProvider].lookups).map(([key, lookup]) => ({ key: `${provider}_${key}`, ...lookup })));
}

export function keyAppLookup(key: string): { provider: KeyProvider; lookup: string } | null {
  const [provider = '', ...rest] = key.split('_');
  const lookup = rest.join('_');
  return isKeyProvider(provider) && Object.hasOwn(KEY_APPS[provider].lookups, lookup) ? { provider, lookup } : null;
}

export async function runKeyApp(
  deps: AppsDeps,
  teamId: number,
  { provider, lookup }: { provider: KeyProvider; lookup: string },
  email: string,
  details: Record<string, unknown>,
): Promise<unknown> {
  const access = await accessFor(deps, teamId, provider);
  const { name } = PROVIDERS[provider];
  if (!access) throw new ConnectorError(`Connect ${name} first.`);
  try {
    return await KEY_APPS[provider].run(getterFor(deps, provider, access.token), lookup, email, details);
  } catch (error) {
    if (error instanceof MissingDetail) throw error;
    if (error instanceof KeyRefused) await markSignInLost(deps, teamId, provider, 'The key stopped working. Connect again with a new one.');
    else console.error(`[lookups] ${name} ${lookup} failed for team ${teamId}:`, (error as Error).message);
    throw new ConnectorError(`${name} didn't answer. Try again.`);
  }
}
