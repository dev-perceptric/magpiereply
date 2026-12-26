import { createHmac, timingSafeEqual } from 'node:crypto';

// Passes the brain hands back to us during a turn. We sign them, so neither the model nor the brain can change which
// team or customer they're for. Each kind of pass has its own label, so one can't be used as another.

// Longer than any turn takes.
const PASS_MINUTES = 10;

function signature(encryptionKey: string, label: string, payload: string): Buffer {
  const key = createHmac('sha256', Buffer.from(encryptionKey, 'base64')).update(label).digest();
  return createHmac('sha256', key).update(payload).digest();
}

export function signPass(encryptionKey: string, label: string, data: object): string {
  const payload = Buffer.from(JSON.stringify({ ...data, until: Date.now() + PASS_MINUTES * 60_000 })).toString('base64url');
  return `${payload}.${signature(encryptionKey, label, payload).toString('base64url')}`;
}

// What the pass holds, or null when it's not ours, not this kind, or too old.
export function openPass<T extends object>(encryptionKey: string, label: string, pass: string): T | null {
  const [payload = '', given = ''] = pass.split('.');
  const expected = signature(encryptionKey, label, payload);
  const actual = Buffer.from(given, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const { until, ...data } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as T & { until: number };
  return Date.now() < until ? (data as unknown as T) : null;
}
