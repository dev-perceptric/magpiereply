import { isIP } from 'node:net';
import type { HttpBindings } from '@hono/node-server';
import type { Context } from 'hono';
import { hashHookId } from '../crypto.js';
import type { McpCaller } from './caller.js';

// Stands between strangers and Rails. Everything this service asks Rails comes from one address with one limit there,
// drafts and replies included, so made-up tokens mustn't use it up.

export const FAILED_TOKENS_PER_MINUTE = 30;
// Of each kind: tokens that worked, tokens that were refused and addresses.
export const MAX_REMEMBERED = 10_000;
const MINUTE_MS = 60_000;

type Answer = McpCaller | 'busy' | 'unavailable' | null;

export interface TokenGate {
  // Answers what ask does. An address over its limit gets 'busy', except for tokens that worked before.
  check: (token: string, address: string, ask: () => Promise<Answer>) => Promise<Answer>;
}

// Keeps the newest entries.
function remember<T>(entries: Map<string, T>, key: string, value: T): void {
  entries.delete(key);
  entries.set(key, value);
  if (entries.size > MAX_REMEMBERED) entries.delete(entries.keys().next().value!);
}

export function createTokenGate(): TokenGate {
  // Tokens are kept as hashes. One that worked is still asked about on every call, because a role can be lost.
  const worked = new Map<string, true>();
  const refusedUntil = new Map<string, number>();
  const failures = new Map<string, { count: number; until: number }>();

  const failuresFrom = (address: string) => {
    const current = failures.get(address);
    if (current && current.until > Date.now()) return current;
    const fresh = { count: 0, until: Date.now() + MINUTE_MS };
    remember(failures, address, fresh);
    return fresh;
  };

  return {
    check: async (token, address, ask) => {
      const hash = hashHookId(token);
      if ((refusedUntil.get(hash) ?? 0) > Date.now()) return null;

      const unknownFrom = worked.has(hash) ? null : failuresFrom(address);
      if (unknownFrom) {
        if (unknownFrom.count >= FAILED_TOKENS_PER_MINUTE) return 'busy';
        // Counted before Rails answers, so a burst can't pass the limit together, and taken back unless it fails.
        unknownFrom.count++;
      }
      const answer = await ask();
      if (answer === null) {
        worked.delete(hash);
        remember(refusedUntil, hash, Date.now() + MINUTE_MS);
        return null;
      }
      if (unknownFrom) unknownFrom.count--;
      if (typeof answer === 'object') remember(worked, hash, true);
      return answer;
    },
  };
}

// Where a call comes from. Our proxy, Traefik, adds the address it saw at the end of x-forwarded-for. Anything before
// that may be made up. Without a proxy it's the address of the connection itself.
export function clientAddress(c: Context): string {
  const seenByProxy = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '';
  const incoming = (c.env as Partial<HttpBindings> | undefined)?.incoming;
  return networkOf(isIP(seenByProxy) ? seenByProxy : (incoming?.socket.remoteAddress ?? 'unknown'));
}

// One person usually gets a whole /64 of IPv6 addresses, so those count as one.
function networkOf(address: string): string {
  const plain = address.replace(/^::ffff:(?=\d+\.)/i, '');
  if (isIP(plain) !== 6) return plain;
  const [start, end] = plain.split('::').map(part => part.split(':').filter(Boolean));
  const zeros = end ? Array<string>(Math.max(0, 8 - start!.length - end.length)).fill('0') : [];
  return [...start!, ...zeros, ...(end ?? [])].slice(0, 4).map(group => parseInt(group, 16).toString(16)).join(':');
}
