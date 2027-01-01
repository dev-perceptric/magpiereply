import { loadConfig } from './config.js';
import { createAppClient } from './chatwoot.js';
import { createBrainClient } from './brain.js';
import { createDb, migrate } from './db.js';
import { createReaderClient } from './reader.js';
import { sweepActions } from './jobs/action-sweep.js';
import { readSource } from './jobs/read-source.js';
import { failStuckRuns, recheckAnswers, runAnswers } from './jobs/answers.js';
import { runDraft } from './jobs/draft.js';
import { runQuestions } from './jobs/questions.js';
import { runReplay } from './jobs/replay.js';
import { learnFromChats } from './jobs/learn.js';
import { sweepQuietChats } from './jobs/quiet-sweep.js';
import { failStuckSetups, runSetup } from './jobs/setup.js';
import { failStuckSets, failStuckTests } from './jobs/stuck-sets.js';
import { syncKnowledge } from './jobs/sync-knowledge.js';
import { handleTurn } from './jobs/turn.js';
import { giveFailedTurnToPeople } from './jobs/turn-failed.js';
import { putCallInInbox } from './jobs/voice-call.js';
import { createTranscriber } from './voice-notes.js';
import { purgeCalls } from './voice/store.js';
import { sourcesDueForRead } from './sources.js';
import { purgeChangeSets } from './drafting/store.js';
import { purgeTurns } from './turns.js';
import {
  ACTIONS_QUEUE,
  ACTIONS_SCHEDULE,
  ANSWERS_QUEUE,
  DRAFT_QUEUE,
  enqueueRead,
  enqueueRecheck,
  enqueueSetup,
  enqueueSync,
  enqueueVoiceRefresh,
  hasOtherTurn,
  IMPORT_READ_QUEUE,
  PURGE_TURNS_QUEUE,
  PURGE_TURNS_SCHEDULE,
  STUCK_SETS_QUEUE,
  STUCK_SETS_SCHEDULE,
  READ_QUEUE,
  SETUP_QUEUE,
  RECHECK_QUEUE,
  READ_RETRY_LIMIT,
  REFRESH_QUEUE,
  REFRESH_SCHEDULE,
  QUESTIONS_QUEUE,
  LEARN_QUEUE,
  LEARN_SCHEDULE,
  QUIET_QUEUE,
  QUIET_SCHEDULE,
  REPLAY_QUEUE,
  startQueue,
  SYNC_QUEUE,
  SYNC_SCHEDULE,
  TURN_FAILED_QUEUE,
  TURN_QUEUE,
  VOICE_CALL_QUEUE,
  type AnswersJob,
  type TeamJob,
  type VoiceCallJob,
  type DraftJob,
  type SetupJob,
  type ReadJob,
  type QuestionsJob,
  type ReplayJob,
  type SyncJob,
  type TurnJob,
} from './queue.js';

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
await migrate(db);
const boss = await startQueue(config.DATABASE_URL);
const brain = config.BRAIN_URL && config.BRAIN_API_KEY ? createBrainClient(config.BRAIN_URL, config.BRAIN_API_KEY) : undefined;
const transcribe = config.CARTESIA_API_KEY ? createTranscriber(config.CARTESIA_API_KEY) : undefined;

await boss.work<TurnJob>(TURN_QUEUE, { localConcurrency: 4 }, async jobs => {
  for (const job of jobs) {
    await handleTurn(
      {
        db,
        encryptionKey: config.ENCRYPTION_KEY,
        appClientFor: token => createAppClient(config.APP_URL, token),
        brain,
        apps: { publicUrl: config.PUBLIC_URL, env: process.env },
        verificationEmails: config.VERIFICATION_EMAILS === 'on',
        transcribe,
      },
      job,
    );
  }
});
await boss.work<TurnJob>(TURN_FAILED_QUEUE, async jobs => {
  for (const job of jobs) {
    if (await hasOtherTurn(boss, job.data)) continue;
    await giveFailedTurnToPeople({ db, encryptionKey: config.ENCRYPTION_KEY, appClientFor: token => createAppClient(config.APP_URL, token) }, job.data);
  }
});
await boss.work<VoiceCallJob>(VOICE_CALL_QUEUE, { localConcurrency: 2 }, async jobs => {
  for (const job of jobs) {
    await putCallInInbox({ db, encryptionKey: config.ENCRYPTION_KEY, appClientFor: token => createAppClient(config.APP_URL, token) }, job.data.callId);
  }
});
await boss.work(ACTIONS_QUEUE, async () => {
  await sweepActions({
    db,
    encryptionKey: config.ENCRYPTION_KEY,
    appClientFor: token => createAppClient(config.APP_URL, token),
    apps: { publicUrl: config.PUBLIC_URL, env: process.env },
  });
});
await boss.schedule(ACTIONS_QUEUE, ACTIONS_SCHEDULE);
if (brain) {
  const appClientFor = (token: string) => createAppClient(config.APP_URL, token);
  const syncDeps = {
    db,
    encryptionKey: config.ENCRYPTION_KEY,
    appClientFor,
    brain,
    publicAppUrl: config.APP_PUBLIC_URL ?? config.APP_URL,
    recheckAnswers: (teamId: number) => enqueueRecheck(boss, { teamId }),
    refreshVoice: (teamId: number) => enqueueVoiceRefresh(boss, { teamId }),
  };
  await boss.work<SyncJob>(SYNC_QUEUE, async jobs => {
    for (const job of jobs) {
      const results = await syncKnowledge(syncDeps, job.data.teamId);
      for (const result of results.filter(team => team.changed)) {
        console.log(`[sync] team ${result.teamId}: ${result.articles} articles and pages sent to the brain`);
      }
    }
  });
  await boss.schedule(SYNC_QUEUE, SYNC_SCHEDULE);
  await boss.work(QUIET_QUEUE, () => sweepQuietChats({ db, encryptionKey: config.ENCRYPTION_KEY, appClientFor, brain }));
  await boss.schedule(QUIET_QUEUE, QUIET_SCHEDULE);
  await boss.work(LEARN_QUEUE, () => learnFromChats(syncDeps));
  await boss.schedule(LEARN_QUEUE, LEARN_SCHEDULE);
  await boss.work<ReplayJob>(REPLAY_QUEUE, async jobs => {
    for (const job of jobs) {
      await runReplay(
        { db, encryptionKey: config.ENCRYPTION_KEY, appClientFor, brain, apps: { publicUrl: config.PUBLIC_URL, env: process.env } },
        job.data.evalRunId,
      );
    }
  });
  await boss.work<QuestionsJob>(QUESTIONS_QUEUE, async jobs => {
    for (const job of jobs) {
      await runQuestions({ db, encryptionKey: config.ENCRYPTION_KEY, appClientFor, brain }, job.data.evalRunId);
    }
  });
  await boss.work<DraftJob>(DRAFT_QUEUE, { localConcurrency: 4 }, async jobs => {
    for (const job of jobs) await runDraft({ db, brain }, job.data.setId);
  });
  // A setup takes minutes, so two at a time is plenty.
  const setupDeps = { ...syncDeps, wait: (setupId: number) => enqueueSetup(boss, { setupId }, { isWaiting: true }) };
  await boss.work<SetupJob>(SETUP_QUEUE, { localConcurrency: 2 }, async jobs => {
    for (const job of jobs) await runSetup(setupDeps, job.data.setupId);
  });
  await boss.work<AnswersJob>(ANSWERS_QUEUE, { localConcurrency: 2 }, async jobs => {
    for (const job of jobs) await runAnswers(syncDeps, job.data.runId);
  });
  await boss.work<TeamJob>(RECHECK_QUEUE, async jobs => {
    for (const job of jobs) await recheckAnswers(syncDeps, job.data.teamId);
  });
  await boss.send(SYNC_QUEUE, {}); // once now, so a fresh start doesn't wait 15 minutes
}
if (config.READER_URL && config.READER_API_KEY) {
  const reader = createReaderClient(config.READER_URL, config.READER_API_KEY);
  const readDeps = {
    db,
    reader,
    syncTeam: (teamId: number) => enqueueSync(boss, { teamId }),
    apps: { db, encryptionKey: config.ENCRYPTION_KEY, publicUrl: config.PUBLIC_URL, env: process.env },
  };
  const readJobs = async (jobs: Array<{ data: ReadJob; retryCount: number }>) => {
    for (const job of jobs) await readSource(readDeps, job.data.sourceId, job.retryCount >= READ_RETRY_LIMIT);
  };
  // One website or file at a time: Docling can use a lot of memory on a long PDF.
  await boss.work<ReadJob>(READ_QUEUE, { localConcurrency: 1 }, readJobs);
  // Imports mostly wait on other services; four at a time.
  await boss.work<ReadJob>(IMPORT_READ_QUEUE, { localConcurrency: 4 }, readJobs);
  await boss.work(REFRESH_QUEUE, async () => {
    for (const source of await sourcesDueForRead(db)) await enqueueRead(boss, { sourceId: source.id }, source.kind);
  });
  await boss.schedule(REFRESH_QUEUE, REFRESH_SCHEDULE);
}
// Turn records are kept 180 days, AI change sets 90.
await boss.work(PURGE_TURNS_QUEUE, async () => {
  const removed = await purgeTurns(db);
  if (removed > 0) console.log(`[worker] purged ${removed} old turn records`);
  const calls = await purgeCalls(db);
  if (calls > 0) console.log(`[worker] purged ${calls} old call records`);
  const sets = await purgeChangeSets(db);
  if (sets > 0) console.log(`[worker] purged ${sets} old AI change sets`);
});
await boss.schedule(PURGE_TURNS_QUEUE, PURGE_TURNS_SCHEDULE);
await boss.work(STUCK_SETS_QUEUE, async () => {
  const stuck = await failStuckSets(db);
  if (stuck > 0) console.log(`[worker] ended ${stuck} AI change sets whose job never came back`);
  const runs = await failStuckRuns(db);
  if (runs > 0) console.log(`[worker] ended ${runs} answer searches whose job never came back`);
  const tests = await failStuckTests(db);
  if (tests > 0) console.log(`[worker] ended ${tests} test runs whose job never came back`);
  const setups = await failStuckSetups(db);
  if (setups > 0) console.log(`[worker] ended ${setups} setups whose job never came back`);
});
await boss.schedule(STUCK_SETS_QUEUE, STUCK_SETS_SCHEDULE);
await boss.send(STUCK_SETS_QUEUE, {}); // once now, since a restart is what leaves them behind

console.log(
  `[worker] waiting for turns${brain ? ', drafting with the brain, syncing help centers' : ''}${config.READER_URL ? ', reading websites, files and imports' : ''}`,
);

async function shutdown(): Promise<void> {
  await boss.stop({ graceful: true });
  await db.end();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
