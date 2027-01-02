import type { AppClient } from '../chatwoot.js';
import { withFilesRead } from '../attachments.js';
import type { BrainClient } from '../brain.js';
import type { AppContact } from '../train/customer-data.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { findTeam } from '../repo.js';
import { lookupsForTurn } from '../lookups/index.js';
import { connectionsForTurn, type AppsDeps } from '../apps.js';
import { customerOf, historyOf } from './turn.js';
import { trainForBrain } from '../train/for-brain.js';
import { companyOf, contactOf, customerFacts, fieldDetailsOf, type AppCompany } from '../train/customer-data.js';
import { getSection } from '../train/sections.js';

// How many past replies one replay test reads again. About $0.006 each.
export const REPLAY_CASES = 30;

export interface ReplayDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
  brain: BrainClient;
  // The team's apps, so replayed answers can look things up the way live ones do.
  apps?: Omit<AppsDeps, 'db' | 'encryptionKey'>;
}

interface PastReply {
  draftId: number;
  conversationId: number;
  reference: string;
  // The newest customer message the original draft answered.
  cutoff: number;
}

// The replies teammates sent from the side panel, newest first, with the customer message each one answered.
async function pastReplies(db: Db, teamId: number): Promise<PastReply[]> {
  const result = await db.query<{ id: string; conversation_id: string; sent_content: string; cutoff: string | null }>(
    `select d.id, d.conversation_id, d.sent_content,
       (select max(value::bigint) from agent.run_steps s, jsonb_array_elements_text(s.input -> 'messageIds')
        where s.run_id = d.run_id and s.name = 'brain') as cutoff
     from agent.drafts d
     where d.team_id = $1 and d.status = 'sent' and d.sent_by = 'person' and btrim(coalesce(d.sent_content, '')) <> ''
     order by d.id desc limit $2`,
    [teamId, REPLAY_CASES],
  );
  return result.rows
    .filter(row => row.cutoff !== null)
    .map(row => ({ draftId: Number(row.id), conversationId: Number(row.conversation_id), reference: row.sent_content, cutoff: Number(row.cutoff) }));
}

export async function startReplay(db: Db, teamId: number): Promise<number> {
  const result = await db.query<{ id: string }>("insert into agent.eval_runs (team_id, kind) values ($1, 'replay') returning id", [teamId]);
  return Number(result.rows[0]!.id);
}

// Asks today's Magpie each past question again, as the customer saw the conversation then, and grades its answer
// against what the teammate sent. Nothing is sent or saved in the conversation.
export async function runReplay(deps: ReplayDeps, evalRunId: number): Promise<void> {
  const run = await deps.db.query<{ team_id: string }>('select team_id from agent.eval_runs where id = $1', [evalRunId]);
  const team = run.rows[0] ? await findTeam(deps.db, Number(run.rows[0].team_id)) : null;
  if (!team) return;

  try {
    const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
    const connections = deps.apps ? await connectionsForTurn({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps }, team.id) : [];
    // Replays use the draft: the version a publish would send live, so a failing test warns before it ships.
    const train = await trainForBrain(deps.db, team.id, 'draft');
    const { value: customerData } = await getSection(deps.db, team.id, 'draft', 'customer_data');
    // Fetched once per run: the same contact asks many past questions.
    const contacts = new Map<number, AppContact | null>();
    const companies = new Map<number, AppCompany | null>();
    const details = fieldDetailsOf(customerData);
    let cases = 0;
    let passed = 0;
    let cost = 0;
    for (const past of await pastReplies(deps.db, team.id)) {
      const messages = (await app.listMessages(team.accountId, past.conversationId, past.cutoff + 1)).filter(message => message.id <= past.cutoff);
      const history = historyOf(await withFilesRead(deps.db, team.id, messages));
      if (history.length === 0) continue;
      const conversation = await app.getConversation(team.accountId, past.conversationId);
      const senderId = conversation.meta.sender?.id;
      if (senderId !== undefined && !contacts.has(senderId)) contacts.set(senderId, await contactOf(app, team.accountId, conversation));
      const contact = senderId === undefined ? null : (contacts.get(senderId) ?? null);
      if (senderId !== undefined && !companies.has(senderId)) companies.set(senderId, await companyOf(app, team.accountId, contact, customerData.enabled));
      const company = senderId === undefined ? null : (companies.get(senderId) ?? null);
      const facts = customerFacts(customerData.enabled, { contact, conversation, company }, details);
      const customer = { ...customerOf(conversation), facts };
      const lookups = deps.apps ? await lookupsForTurn({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps }, team.id, customer) : undefined;
      const now = await deps.brain.runTurn({ train, team_id: String(team.id), customer, history, connections, lookups });
      const grade = await deps.brain.grade({
        history,
        candidate: now.reply ?? '',
        reference: past.reference,
        unsupported: now.check?.unsupported ?? null,
      });
      cost += Number(now.cost_usd ?? 0) + Number(grade.cost_usd ?? 0);
      cases += 1;
      if (grade.verdict !== 'wrong') passed += 1;
      await deps.db.query(
        `insert into agent.eval_cases (eval_run_id, conversation_id, draft_id, question, reference, candidate, verdict, reason)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [evalRunId, past.conversationId, past.draftId, history[history.length - 1]!.content, past.reference, now.reply, grade.verdict, grade.reason],
      );
      await deps.db.query('update agent.eval_runs set cases = $2, passed = $3, cost_usd = $4 where id = $1', [evalRunId, cases, passed, cost]);
    }
    await deps.db.query("update agent.eval_runs set status = 'done', finished_at = now() where id = $1", [evalRunId]);
  } catch (error) {
    await deps.db.query("update agent.eval_runs set status = 'failed', error = $2, finished_at = now() where id = $1", [
      evalRunId,
      (error as Error).message.slice(0, 300),
    ]);
    throw error;
  }
}

export interface EvalRunRow {
  id: number;
  kind: 'replay' | 'questions';
  status: 'running' | 'done' | 'failed';
  cases: number;
  passed: number;
  costUsd: number;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export async function listEvalRuns(db: Db, teamId: number): Promise<EvalRunRow[]> {
  const result = await db.query<{
    id: string;
    kind: EvalRunRow['kind'];
    status: EvalRunRow['status'];
    cases: number;
    passed: number;
    cost_usd: string;
    error: string | null;
    started_at: Date;
    finished_at: Date | null;
  }>('select id, kind, status, cases, passed, cost_usd, error, started_at, finished_at from agent.eval_runs where team_id = $1 order by id desc limit 20', [
    teamId,
  ]);
  return result.rows.map(row => ({
    id: Number(row.id),
    kind: row.kind,
    status: row.status,
    cases: row.cases,
    passed: row.passed,
    costUsd: Number(row.cost_usd),
    error: row.error,
    startedAt: row.started_at.toISOString(),
    finishedAt: row.finished_at?.toISOString() ?? null,
  }));
}

export async function evalCases(db: Db, teamId: number, evalRunId: number) {
  const result = await db.query<{
    conversation_id: string | null;
    question: string;
    reference: string;
    candidate: string | null;
    verdict: string;
    reason: string | null;
  }>(
    `select c.conversation_id, c.question, c.reference, c.candidate, c.verdict, c.reason
     from agent.eval_cases c join agent.eval_runs r on r.id = c.eval_run_id
     where r.id = $1 and r.team_id = $2 order by c.id`,
    [evalRunId, teamId],
  );
  return result.rows.map(row => ({
    conversationId: row.conversation_id === null ? null : Number(row.conversation_id),
    question: row.question,
    reference: row.reference,
    candidate: row.candidate,
    verdict: row.verdict,
    reason: row.reason,
  }));
}
