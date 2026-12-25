import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { ImportError } from './types.js';

export const NOT_PUBLIC = 'This help center is private or the address is wrong.';
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 30_000;

export type Lookup = (host: string) => Promise<string[]>;

export const resolveAll: Lookup = async host => (await dnsLookup(host, { all: true })).map(entry => entry.address);

function ipv4Public(address: string): boolean {
  const [a = 0, b = 0] = address.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false; // unspecified, private, loopback, multicast, reserved
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
  if (a === 192 && b === 0 && address.startsWith('192.0.0.')) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  return true;
}

export function isPublicAddress(input: string): boolean {
  const address = input.toLowerCase().replace(/^\[|\]$/g, '');
  const kind = isIP(address);
  if (kind === 4) return ipv4Public(address);
  if (kind !== 6) return false;
  // IPv4-mapped (::ffff:a.b.c.d or ::ffff:hhhh:hhhh) and the deprecated IPv4-compatible forms.
  const dotted = address.match(/^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted?.[1]) return ipv4Public(dotted[1]);
  const hex = address.match(/^(?:::ffff:|::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex?.[1] && hex[2]) {
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    return ipv4Public(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  if (address === '::' || address === '::1') return false;
  const first = parseInt(address.split(':')[0] || '0', 16);
  if ((first & 0xfe00) === 0xfc00) return false; // ULA fc00::/7
  if ((first & 0xffc0) === 0xfe80) return false; // link-local
  if ((first & 0xff00) === 0xff00) return false; // multicast
  return true;
}

// Throws unless the address is https on 443 and every address its host resolves to is public.
export async function checkPublic(url: URL, lookup: Lookup): Promise<void> {
  if (url.protocol !== 'https:' || (url.port !== '' && url.port !== '443')) throw new ImportError(NOT_PUBLIC);
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, '')).catch(() => []);
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) throw new ImportError(NOT_PUBLIC);
}

// Fetches a team-typed address: https on 443 only, every resolved address public, redirects checked hop by hop,
// 30 seconds per request. A refused host is an ImportError; a timeout is a plain Error so the queue retries.
export async function publicFetch(fetcher: typeof fetch, input: string, init: RequestInit = {}, lookup: Lookup = resolveAll): Promise<Response> {
  let url = new URL(input);
  for (let hop = 0; ; hop += 1) {
    await checkPublic(url, lookup);
    const response = await fetcher(url.toString(), { ...init, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get('location');
    if (!location || hop >= MAX_REDIRECTS) throw new ImportError(NOT_PUBLIC);
    url = new URL(location, url);
  }
}
