import { PgBoss, type Queue } from 'pg-boss';
import { isImportKind } from './sources.js';

export const TURN_QUEUE = 'turn';
// Turns that failed on every try, on their way to a person.
export const TURN_FAILED_QUEUE = 'turn_failed';
// Longer than every wait in a turn added up (voice notes, pictures, rules, then the answer). A turn that outlives this
// runs next to its own retry, and the customer gets two answers.
const TURN_EXPIRE_SECONDS = 300;
// How soon a turn is tried again when its worker died in the middle of it.
const TURN_HEARTBEAT_SECONDS = 60;
export const SYNC_QUEUE = 'sync_knowledge';
// Help center changes reach the brain within 15 minutes.
export const SYNC_SCHEDULE = '*/15 * * * *';

export const READ_QUEUE = 'read_source';
// Imports read from other services (Shopify, Zendesk, Intercom, Notion, Confluence) and mostly wait on them, so they
// run four at a time on their own queue and a slow one doesn't hold up websites and files.
export const IMPORT_READ_QUEUE = 'read_import';
export const REFRESH_QUEUE = 'refresh_websites';
export const READ_RETRY_LIMIT = 2;
// A turn is tried this many more times after the first; the last failure is recorded as a failed turn.
export const TURN_RETRY_LIMIT = 3;
// Websites are read again once a day.
export const REFRESH_SCHEDULE = '17 3 * * *';

// Turn records older than 180 days are deleted once a day, at a different minute from the website refresh.
// Ends AI change sets whose job never came back.
export const STUCK_SETS_QUEUE = 'stuck-sets';
export const STUCK_SETS_SCHEDULE = '*/5 * * * *';
// How long an Ask AI, Draft with AI or build job may run.
export const DRAFT_EXPIRE_SECONDS = 300;
export const BUILD_EXPIRE_SECONDS = 1800;
export const TEST_EXPIRE_SECONDS = 1800;

// Refunds: reminders, checks in Stripe, and messages about them.
export const ACTIONS_QUEUE = 'sweep_actions';
export const ACTIONS_SCHEDULE = '* * * * *';

// Chats whose customer went quiet after Magpie's answer.
export const QUIET_QUEUE = 'sweep_quiet';
export const QUIET_SCHEDULE = '*/2 * * * *';

// Questions from chats the content didn't cover, for the Answers page.
export const LEARN_QUEUE = 'learn_questions';
export const LEARN_SCHEDULE = '*/10 * * * *';

export const PURGE_TURNS_QUEUE = 'purge-turns';
export const PURGE_TURNS_SCHEDULE = '47 3 * * *';

export const REPLAY_QUEUE = 'replay_test';
export const QUESTIONS_QUEUE = 'question_test';

// Ask AI and Draft with AI: one brain call each, run off the web request. No retry: a failed set shows as failed.
export const DRAFT_QUEUE = 'ai_draft';

// One-button setup: waits for the content, then finds answers and drafts the agent. No retry: a failed one shows as failed.
export const SETUP_QUEUE = 'set_up_agent';
export const SETUP_EXPIRE_SECONDS = 1800;
// How often it looks whether the content has been read.
const SETUP_WAIT_SECONDS = 5;

export interface SetupJob {
  setupId: number;
}

// What customers ask most and what the content says. Two calls to the brain at most, 4 minutes each. No retry: a failed run
// shows as failed.
export const ANSWERS_QUEUE = 'find_answers';
export const ANSWERS_EXPIRE_SECONDS = 900;
// Answers whose page changed, checked again. Tried once more, then left for the next time the content changes.
export const RECHECK_QUEUE = 'recheck_answers';

// New answers on their way to a team's phone agents. The API runs these, because only it has the voice provider's key.
export const VOICE_REFRESH_QUEUE = 'voice_refresh';
// Starts and stops limiting calls when a team's credits run out or come back.
export const VOICE_LIMITS_QUEUE = 'voice_limits';
export const VOICE_LIMITS_SCHEDULE = '* * * * *';
// A person often answers a few questions in a row, so they go together.
const VOICE_REFRESH_DELAY_SECONDS = 10;

export interface AnswersJob {
  runId: number;
}

export interface TeamJob {
  teamId: number;
}

// A finished phone call on its way to the inbox. Tried for about an hour, in case the app is restarting.
export const VOICE_CALL_QUEUE = 'voice_call';

export interface VoiceCallJob {
  callId: number;
}

export interface DraftJob {
  setId: number;
}

export interface ReplayJob {
  evalRunId: number;
}

export interface QuestionsJob {
  evalRunId: number;
}

export interface SyncJob {
  // One team after its websites or files changed; all teams on the schedule.
  teamId?: number;
}

export interface ReadJob {
  sourceId: number;
}

// The queue a source's read goes to, by its kind.
export function readQueueFor(kind: string): string {
  return isImportKind(kind) ? IMPORT_READ_QUEUE : READ_QUEUE;
}

export interface TurnJob {
  teamId: number;
  conversationId: number;
  // The channel the message came in on, for its mode. Jobs queued before channels had modes have none.
  inboxId?: number;
}

// createQueue leaves a queue that already exists as it was, so its options are also set again on every start. The policy
// can't change once a queue is made.
async function setUpQueue(boss: PgBoss, name: string, { policy, ...options }: Omit<Queue, 'name'>): Promise<void> {
  await boss.createQueue(name, { policy, ...options });
  await boss.updateQueue(name, options);
}

export async function startQueue(databaseUrl: string): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: databaseUrl, schema: 'pgboss' });
  boss.on('error', error => console.error('[queue]', error));
  await boss.start();
  // Tried for about 2 hours, in case the app is what's down.
  await setUpQueue(boss, TURN_FAILED_QUEUE, { policy: 'standard', retryLimit: 8, retryDelay: 15, retryBackoff: true, expireInSeconds: 120 });
  // "stately" with a key per conversation: at most one waiting and one running turn per
  // conversation, so a burst of customer messages becomes a single turn.
  await setUpQueue(boss, TURN_QUEUE, {
    policy: 'stately',
    retryLimit: TURN_RETRY_LIMIT,
    retryDelay: 5,
    retryBackoff: true,
    expireInSeconds: TURN_EXPIRE_SECONDS,
    heartbeatSeconds: TURN_HEARTBEAT_SECONDS,
    deadLetter: TURN_FAILED_QUEUE,
  });
  // One sync at a time; a slow one simply delays the next.
  await setUpQueue(boss, SYNC_QUEUE, { policy: 'singleton', retryLimit: 2, retryDelay: 60, expireInSeconds: 600 });
  // At most one waiting and one running read per website or file. A crawl can take several minutes.
  const readOptions = { policy: 'stately', retryLimit: READ_RETRY_LIMIT, retryDelay: 120, retryBackoff: true, expireInSeconds: 1200 } as const;
  await setUpQueue(boss, READ_QUEUE, readOptions);
  // An import stops reading pages after IMPORT_TIME_LIMIT_MS (10 minutes), leaving time to convert and save inside the expiry.
  await setUpQueue(boss, IMPORT_READ_QUEUE, readOptions);
  await setUpQueue(boss, PURGE_TURNS_QUEUE, { policy: 'singleton', retryLimit: 1, expireInSeconds: 600 });
  await setUpQueue(boss, REFRESH_QUEUE, { policy: 'singleton', retryLimit: 1, expireInSeconds: 300 });
  // A replay test reads up to 30 past replies again; no retry, a failed run just shows as failed.
  await setUpQueue(boss, REPLAY_QUEUE, { policy: 'standard', retryLimit: 0, expireInSeconds: TEST_EXPIRE_SECONDS });
  await setUpQueue(boss, QUESTIONS_QUEUE, { policy: 'standard', retryLimit: 0, expireInSeconds: TEST_EXPIRE_SECONDS });
  await setUpQueue(boss, DRAFT_QUEUE, { policy: 'standard', retryLimit: 0, expireInSeconds: DRAFT_EXPIRE_SECONDS });
  await setUpQueue(boss, SETUP_QUEUE, { policy: 'standard', retryLimit: 0, expireInSeconds: SETUP_EXPIRE_SECONDS });
  await setUpQueue(boss, ANSWERS_QUEUE, { policy: 'standard', retryLimit: 0, expireInSeconds: ANSWERS_EXPIRE_SECONDS });
  await setUpQueue(boss, RECHECK_QUEUE, { policy: 'stately', retryLimit: 1, retryDelay: 60, expireInSeconds: ANSWERS_EXPIRE_SECONDS });
  await setUpQueue(boss, VOICE_REFRESH_QUEUE, { policy: 'stately', retryLimit: 3, retryDelay: 30, retryBackoff: true, expireInSeconds: 300 });
  // The next minute picks up whatever this one leaves.
  await setUpQueue(boss, VOICE_LIMITS_QUEUE, { policy: 'singleton', retryLimit: 0, expireInSeconds: 600 });
  await setUpQueue(boss, VOICE_CALL_QUEUE, { policy: 'stately', retryLimit: 7, retryDelay: 15, retryBackoff: true, expireInSeconds: 120 });
  // The next minute picks up whatever a failed run left. A hundred slow Stripe reads take a few minutes.
  await setUpQueue(boss, ACTIONS_QUEUE, { policy: 'singleton', retryLimit: 0, expireInSeconds: 900 });
  // The next run picks up whatever this one leaves. Shorter than the 15 minutes a chat stays claimed.
  await setUpQueue(boss, LEARN_QUEUE, { policy: 'singleton', retryLimit: 0, expireInSeconds: 900 });
  await setUpQueue(boss, QUIET_QUEUE, { policy: 'singleton', retryLimit: 0, expireInSeconds: 600 });
  await setUpQueue(boss, STUCK_SETS_QUEUE, { policy: 'singleton', retryLimit: 1, expireInSeconds: 60 });
  return boss;
}

export function turnKey(job: TurnJob): string {
  return `${job.teamId}:${job.conversationId}`;
}

// Returns false when a turn for this conversation is already waiting; that turn will read the new message too.
export async function enqueueTurn(boss: PgBoss, job: TurnJob, delaySeconds: number): Promise<boolean> {
  const id = await boss.send(TURN_QUEUE, job, { singletonKey: turnKey(job), startAfter: delaySeconds });
  return id !== null;
}

// Whether another turn has this conversation. That one answers it, or fails and is handed over itself.
export async function hasOtherTurn(boss: PgBoss, job: TurnJob): Promise<boolean> {
  const turns = await boss.findJobs(TURN_QUEUE, { key: turnKey(job) });
  return turns.some(turn => ['created', 'retry', 'active'].includes(turn.state));
}

export async function enqueueRead(boss: PgBoss, job: ReadJob, kind: string): Promise<void> {
  await boss.send(readQueueFor(kind), job, { singletonKey: String(job.sourceId) });
}

export async function enqueueSync(boss: PgBoss, job: SyncJob): Promise<void> {
  await boss.send(SYNC_QUEUE, job);
}

export async function enqueueReplay(boss: PgBoss, job: ReplayJob): Promise<void> {
  await boss.send(REPLAY_QUEUE, job);
}

export async function enqueueQuestions(boss: PgBoss, job: QuestionsJob): Promise<void> {
  await boss.send(QUESTIONS_QUEUE, job);
}

export async function enqueueDraft(boss: PgBoss, job: DraftJob): Promise<void> {
  await boss.send(DRAFT_QUEUE, job);
}

export async function enqueueSetup(boss: PgBoss, job: SetupJob, { isWaiting = false } = {}): Promise<void> {
  await boss.send(SETUP_QUEUE, job, isWaiting ? { startAfter: SETUP_WAIT_SECONDS } : {});
}

export async function enqueueAnswers(boss: PgBoss, job: AnswersJob): Promise<void> {
  await boss.send(ANSWERS_QUEUE, job);
}

export async function enqueueRecheck(boss: PgBoss, job: TeamJob): Promise<void> {
  await boss.send(RECHECK_QUEUE, job, { singletonKey: String(job.teamId) });
}

export async function enqueueVoiceRefresh(boss: PgBoss, job: TeamJob): Promise<void> {
  await boss.send(VOICE_REFRESH_QUEUE, job, { singletonKey: String(job.teamId), startAfter: VOICE_REFRESH_DELAY_SECONDS });
}

export async function enqueueVoiceCall(boss: PgBoss, job: VoiceCallJob): Promise<void> {
  await boss.send(VOICE_CALL_QUEUE, job, { singletonKey: String(job.callId) });
}
