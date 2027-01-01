import { serve } from '@hono/node-server';
import { loadConfig } from './config.js';
import { createDb, migrate } from './db.js';
import { createAppClient } from './chatwoot.js';
import { createBrainClient } from './brain.js';
import { createHttpApp } from './http.js';
import { oauthFrom } from './mcp/oauth.js';
import { createCartesiaClient } from './voice/cartesia.js';
import { sweepCallLimits } from './voice/limits.js';
import { refreshAnswers, type VoiceDeps } from './voice/publisher.js';
import { createVoiceLibrary } from './voice/voices.js';
import { enqueueAnswers, enqueueDraft, enqueueQuestions, enqueueRead, enqueueReplay, enqueueSetup, enqueueSync, enqueueTurn, enqueueVoiceCall, enqueueVoiceRefresh, startQueue, VOICE_LIMITS_QUEUE, VOICE_LIMITS_SCHEDULE, VOICE_REFRESH_QUEUE, type TeamJob } from './queue.js';

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
await migrate(db);
const boss = await startQueue(config.DATABASE_URL);

const brain = config.BRAIN_URL && config.BRAIN_API_KEY ? createBrainClient(config.BRAIN_URL, config.BRAIN_API_KEY) : undefined;

const cartesia = config.CARTESIA_API_KEY ? createCartesiaClient(config.CARTESIA_API_KEY) : undefined;
const voice: VoiceDeps | undefined = cartesia && {
  db,
  encryptionKey: config.ENCRYPTION_KEY,
  publicUrl: config.PUBLIC_URL,
  client: cartesia,
  voices: createVoiceLibrary(cartesia),
  accounts: config.VOICE_ACCOUNTS,
  apps: { db, encryptionKey: config.ENCRYPTION_KEY, publicUrl: config.PUBLIC_URL, env: process.env },
  appClientFor: token => createAppClient(config.APP_URL, token),
  verificationEmails: config.VERIFICATION_EMAILS === 'on',
  enqueueCall: callId => enqueueVoiceCall(boss, { callId }),
};
if (voice) {
  await boss.work<TeamJob>(VOICE_REFRESH_QUEUE, async jobs => {
    for (const job of jobs) await refreshAnswers(voice, job.data.teamId);
  });
  await boss.work(VOICE_LIMITS_QUEUE, () => sweepCallLimits(voice));
  await boss.schedule(VOICE_LIMITS_QUEUE, VOICE_LIMITS_SCHEDULE);
}

const app = createHttpApp({
  db,
  encryptionKey: config.ENCRYPTION_KEY,
  enqueueTurn: job => enqueueTurn(boss, job, config.TURN_DELAY_SECONDS),
  healthCheck: async () => {
    await db.query('select 1');
  },
  internal: config.INTERNAL_API_KEY
    ? {
        internalApiKey: config.INTERNAL_API_KEY,
        publicUrl: config.PUBLIC_URL,
        enqueueRead: (sourceId, kind) => enqueueRead(boss, { sourceId }, kind),
        enqueueSync: teamId => enqueueSync(boss, { teamId }),
        enqueueReplay: evalRunId => enqueueReplay(boss, { evalRunId }),
        enqueueQuestions: evalRunId => enqueueQuestions(boss, { evalRunId }),
        // The worker runs these jobs only with a brain, so without one the routes answer 503.
        ...(brain
          ? {
              enqueueDraft: (setId: number) => enqueueDraft(boss, { setId }),
              enqueueSetup: (setupId: number) => enqueueSetup(boss, { setupId }),
              enqueueAnswers: (runId: number) => enqueueAnswers(boss, { runId }),
            }
          : {}),
        ...(voice ? { refreshVoice: (teamId: number) => enqueueVoiceRefresh(boss, { teamId }) } : {}),
        apps: { publicUrl: config.PUBLIC_URL, env: process.env },
        appClientFor: token => createAppClient(config.APP_URL, token),
        brain,
        voice,
        canTranscribe: Boolean(config.CARTESIA_API_KEY),
      }
    : undefined,
  voice,
  apps: { publicUrl: config.PUBLIC_URL, env: process.env, publicAppUrl: config.APP_PUBLIC_URL ?? config.APP_URL },
  // Keys are made through the internal routes, so without those nobody could sign in.
  mcp: config.INTERNAL_API_KEY ? { publicAppUrl: config.APP_PUBLIC_URL ?? config.APP_URL, oauth: oauthFrom(config) } : undefined,
  panel: {
    appClientFor: token => createAppClient(config.APP_URL, token),
    publicAppUrl: config.APP_PUBLIC_URL ?? config.APP_URL,
  },
});

const server = serve({ fetch: app.fetch, port: config.PORT }, info => {
  console.log(`[api] listening on ${info.port}`);
});

async function shutdown(): Promise<void> {
  server.close();
  await boss.stop({ graceful: true });
  await db.end();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
