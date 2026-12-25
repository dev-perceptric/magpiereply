import { createHmac, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { CallEnded, runTool, saveEndedCall, signedByCartesia } from './calls.js';
import { eventsSecret, toolSecret, type VoiceDeps } from './publisher.js';
import { findCall } from './store.js';
import { isToolName, SECRET_HEADER } from './tools.js';

// The part of voice the internet can reach: what Cartesia calls during and after a call, and the audio the
// dashboard plays. Each has its own check: a shared secret, a signature, or a link we signed.

const LINK_HOURS = 12;
const HOUR_MS = 60 * 60_000;
const MAX_TOOL_BYTES = 256 * 1024;
// Cartesia's events are 5 MB at most.
const MAX_EVENT_BYTES = 8 * 1024 * 1024;
const PASSED_ON = ['content-type', 'content-length'];

function same(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}

const sign = (encryptionKey: string, what: string): string =>
  createHmac('sha256', Buffer.from(encryptionKey, 'base64')).update(`voice-audio:${what}`).digest('base64url');

// A key for one thing to listen to, good for half a day: "samples", or one call's recording.
export function audioKey(encryptionKey: string, what: string, now = Date.now()): string {
  const until = now + LINK_HOURS * HOUR_MS;
  return `${until}.${sign(encryptionKey, `${what}:${until}`)}`;
}
export function audioKeyWorks(encryptionKey: string, what: string, key: string, now = Date.now()): boolean {
  const [until = '', signature = ''] = key.split('.');
  return Number(until) > now && same(signature, sign(encryptionKey, `${what}:${until}`));
}

const audio = (source: Response | null): Response => {
  if (!source?.ok || !source.body) return Response.json({ error: 'not found' }, { status: 404 });
  const headers = new Headers({ 'cache-control': 'private, max-age=3600' });
  for (const name of PASSED_ON) {
    const value = source.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(source.body, { headers });
};

export function voicePublicRoutes(deps: VoiceDeps): Hono {
  const app = new Hono();

  app.post('/tools/:tool', bodyLimit({ maxSize: MAX_TOOL_BYTES }), async c => {
    if (!same(c.req.header(SECRET_HEADER) ?? '', toolSecret(deps.encryptionKey))) return c.json({ error: 'unauthorized' }, 401);
    const tool = c.req.param('tool');
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const answer = isToolName(tool) && body ? await runTool(deps, tool, body) : null;
    return answer ? c.json(answer) : c.json({ error: 'not found' }, 404);
  });

  app.post('/events', bodyLimit({ maxSize: MAX_EVENT_BYTES }), async c => {
    const secret = await eventsSecret(deps);
    const body = await c.req.text();
    const headers = { id: c.req.header('webhook-id'), timestamp: c.req.header('webhook-timestamp'), signature: c.req.header('webhook-signature') };
    if (!secret || !signedByCartesia(headers, body, secret)) return c.json({ error: 'invalid signature' }, 401);
    const event = CallEnded.safeParse(JSON.parse(body));
    if (!event.success) return c.json({ status: 'ignored' });
    const callId = await saveEndedCall(deps.db, event.data.data);
    if (callId !== null) await deps.enqueueCall?.(callId);
    return c.json({ status: 'saved' });
  });

  app.get('/samples/:voiceId', async c => {
    if (!audioKeyWorks(deps.encryptionKey, 'samples', c.req.query('key') ?? '')) return c.json({ error: 'unauthorized' }, 401);
    return audio(await deps.client.voiceSample(c.req.param('voiceId')).catch(() => null));
  });

  app.get('/recordings/:callId', async c => {
    const callId = c.req.param('callId');
    if (!audioKeyWorks(deps.encryptionKey, `call ${callId}`, c.req.query('key') ?? '')) return c.json({ error: 'unauthorized' }, 401);
    const call = await findCall(deps.db, Number(callId));
    return audio(call?.recorded ? await deps.client.recording(call.cartesiaCallId).catch(() => null) : null);
  });

  return app;
}
