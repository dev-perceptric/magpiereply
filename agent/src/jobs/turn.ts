import type { Db } from '../db.js';
import type { AppClient, AppConversation, AppMessage, ShownSource } from '../chatwoot.js';
import type { BrainClient, BrainTurnResult } from '../brain.js';
import { conversationSpend, recordTurn, type TurnRecord } from '../turns.js';
import { decrypt } from '../crypto.js';
import { contactOf, rememberedFacts } from '../train/customer-data.js';
import { prepareTurn } from '../train/pipeline.js';
import {
  closeDraft,
  finishRun,
  findTeam,
  getConversationState,
  modeForTurn,
  recordStep,
  saveConversationState,
  saveDraft,
  startRun,
  type ConversationState,
  type InboxMode,
  type Team,
  giveBack,
} from '../repo.js';
import { attachmentNames, filesToRead, messageText, readFiles, withFilesRead } from '../attachments.js';
import { spokenLanguage, type Transcribe } from '../voice-notes.js';
import { channelRules, type Audience, type ChannelRules, type Hours } from '../channel-rules.js';
import { reasonOf, recordHandoff, type HandoffReason } from '../handoffs.js';
import { clearQuietCheck, scheduleQuietCheck } from '../quiet.js';
import { recordGap } from '../content.js';
import type { PreparedTurn, Team as AppTeam } from '../train/pipeline.js';
import { TURN_RETRY_LIMIT, type TurnJob } from '../queue.js';
import { addRunCost, countAutoReply, getFlag, monthSpend } from '../trust.js';
import { connectionsForTurn, type AppsDeps } from '../apps.js';
import { recordUses, type UseKind } from '../uses.js';
import { actionsForTurn, finishReply } from '../actions/turn.js';
import { lookupsForTurn, TOOL_PREFIX } from '../lookups/index.js';
import { NEEDS_HUMAN, TOOL_NAMES, type RuleAction } from '../train/types.js';
import { checkCode, MAX_CODES_PER_CONVERSATION, sendCode, verificationState } from '../verify.js';

const HISTORY_LIMIT = 20;
// The steps of a refund. Asking and confirming don't use up the reply limit.
const REFUND_TOOLS = ['propose_refund', 'confirm_refund'];
const WEBSITE_CHANNEL = 'Channel::WebWidget';
const MAX_SHOWN_SOURCES = 3;
const EMAIL_CHANNEL = 'Channel::Email';
// What the customer reads when Magpie's own words were held back and the team wrote no hand-off message.
const HELD_BACK_MESSAGE = 'Thanks for your message. A teammate will take a look and reply here.';
const WEB_WIDGET_CHANNEL = 'Channel::WebWidget';

export interface TurnDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
  // Without a brain, a turn only posts a "received" note (week 1).
  brain?: BrainClient;
  // The team's connected apps (Stripe, Linear, ...); without this, Magpie answers from knowledge only.
  apps?: Omit<AppsDeps, 'db' | 'encryptionKey'>;
  // The app can send email, so Magpie may offer customers a verification code.
  verificationEmails?: boolean;
  // Writes out voice notes. Without it they go to a person.
  transcribe?: Transcribe;
}

// What a turn record holds when the brain was never asked. Each path sets its outcome and what it did.
type TurnFacts = Partial<TurnRecord> & Pick<TurnRecord, 'outcome'>;
const SKIPPED_TURN = {
  engine: 'none',
  handoff: false,
  labels: [],
  costUsd: 0,
  tokensIn: 0,
  tokensOut: 0,
  seconds: null,
  reply: null,
  matched: [],
  tools: [],
  sources: [],
  check: null,
  usage: [],
} satisfies Omit<TurnRecord, 'teamId' | 'runId' | 'conversationId' | 'inboxId' | 'channel' | 'mode' | 'outcome' | 'customerMessage'>;

// What a turn learned before it failed, for the failed-turn record: each part is filled in as the turn gets to it.
interface TurnSoFar {
  channel?: TurnRecord['channel'];
  mode?: TurnRecord['mode'];
  engine?: TurnRecord['engine'];
  customerMessage?: string;
}

function conversationCapNote(capUsd: number): string {
  return `Magpie reached this conversation's limit of $${capUsd.toFixed(2)}, so a person needs to answer.`;
}

// One turn: read the conversation and, when the customer wrote something new, ask the brain. In Draft mode the reply
// becomes a draft for a teammate. In Auto mode Magpie sends it itself, but only when the fact check passed, nothing
// looked like an attack and no money is involved; everything else stays a draft and goes to people.
export async function handleTurn(deps: TurnDeps, job: { id: string; data: TurnJob; retryCount?: number }): Promise<void> {
  const team = await findTeam(deps.db, job.data.teamId);
  if (!team) return;
  const mode = await modeForTurn(deps.db, team, job.data.inboxId);
  if (mode === 'off') return;

  const runId = await startRun(deps.db, {
    teamId: team.id,
    conversationId: job.data.conversationId,
    jobId: job.id,
    attempt: (job.retryCount ?? 0) + 1,
  });

  const soFar: TurnSoFar = {};
  try {
    const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));

    const loadStart = Date.now();
    const loaded = (await app.listMessages(team.accountId, job.data.conversationId)).slice(-HISTORY_LIMIT);
    const messages = await withFilesRead(deps.db, team.id, loaded);
    const lastCustomerMessage = [...messages].reverse().find(isCustomerMessage);
    await recordStep(deps.db, {
      runId,
      name: 'load_messages',
      input: { conversationId: job.data.conversationId },
      output: { count: messages.length, lastCustomerMessageId: lastCustomerMessage?.id ?? null },
      durationMs: Date.now() - loadStart,
    });

    if (await getFlag(deps.db, 'all_paused')) {
      await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'paused' }, durationMs: 0 });
      // In Auto mode the conversation may be waiting in Pending; people need to see it.
      if (mode === 'auto') await app.openConversation(team.accountId, job.data.conversationId);
    } else if (deps.brain) {
      await answerWithBrain(deps, deps.brain, app, { team, runId, mode, inboxId: job.data.inboxId ?? null, soFar }, job.data.conversationId, messages);
    } else {
      const noteStart = Date.now();
      await app.createPrivateNote(team.accountId, job.data.conversationId, `Magpie received this (run #${runId}).`);
      await recordStep(deps.db, { runId, name: 'post_note', durationMs: Date.now() - noteStart });
    }

    await finishRun(deps.db, runId, { status: 'done' });
  } catch (error) {
    const message = (error as Error).message;
    await finishRun(deps.db, runId, { status: 'failed', error: message });
    // The last try: the queue gives up after this, so the turn shows in Sessions as failed, with the error.
    if ((job.retryCount ?? 0) >= TURN_RETRY_LIMIT && !(await jobRecordedTurn(deps.db, team.id, job.data.conversationId, job.id))) {
      await recordTurn(deps.db, {
        teamId: team.id,
        runId,
        conversationId: job.data.conversationId,
        inboxId: job.data.inboxId ?? null,
        channel: soFar.channel ?? 'chat',
        mode: soFar.mode ?? (mode === 'auto' ? 'auto' : 'draft'),
        customerMessage: soFar.customerMessage ?? null,
        ...SKIPPED_TURN,
        engine: soFar.engine ?? 'none',
        outcome: 'failed',
        reply: message,
      });
    }
    throw error; // the queue retries with growing waits, then gives up and turn-failed.ts hands it to people
  }
}

// Whether any try of this job already wrote the turn's record. A failure after that (say, sending the reply) adds no
// second record for the same customer turn. Both reads go through the conversation's indexes.
async function jobRecordedTurn(db: Db, teamId: number, conversationId: number, jobId: string): Promise<boolean> {
  const result = await db.query(
    `select 1 from agent.turns t
       join agent.runs r on r.id = t.run_id and r.team_id = $1 and r.conversation_id = $2 and r.job_id = $3
      where t.team_id = $1 and t.conversation_id = $2
      limit 1`,
    [teamId, conversationId, jobId],
  );
  return result.rows.length > 0;
}

async function answerWithBrain(
  deps: TurnDeps,
  brain: BrainClient,
  app: AppClient,
  ctx: { team: Team; runId: number; mode: InboxMode; inboxId: number | null; soFar?: TurnSoFar },
  conversationId: number,
  messages: AppMessage[],
): Promise<void> {
  const { team, runId, mode } = ctx;
  const ids = { teamId: team.id, accountId: team.accountId, runId };
  let state = await getConversationState(deps.db, team.id, conversationId);
  const rules = await channelRules(deps.db, team.id, ctx.inboxId);

  // Work an earlier try saved but didn't finish: a reply to send, then a note to post. Each goes out once.
  if (state.pendingReply) {
    // The app may have saved it on that earlier try, and only its answer got lost.
    const wasSent = messages.some(message => isPublicReply(message) && message.id > state.lastMessageId && message.content === state.pendingReply);
    const draftId = state.pendingReplyDraftId ?? null;
    // A teammate answered before this try, so the saved reply would talk over them.
    const isTooLate = !wasSent && messages.some(message => isFromPerson(message) && message.id > state.lastMessageId);
    if (wasSent) await recordAutoReply(deps, ids, conversationId, state.pendingReply, draftId, true, 0);
    else if (!isTooLate) await sendAutoReply(deps, app, ids, conversationId, state.pendingReply, draftId, true, state.pendingReplyCounts);
    const sentReplies = (state.autoReplies ?? 0) + (isTooLate ? 0 : 1);
    state = { ...state, pendingReply: null, pendingReplyDraftId: null, pendingReplyCounts: false, autoReplies: sentReplies };
    await saveConversationState(deps.db, team.id, conversationId, state);
  }
  if (state.pendingNote) {
    await postNote(deps, app, ids, conversationId, state.pendingNote);
    state = { ...state, pendingNote: null };
    await saveConversationState(deps.db, team.id, conversationId, state);
  }

  let auto = mode === 'auto' && !(await getFlag(deps.db, 'auto_paused'));
  const conversation = await app.getConversation(team.accountId, conversationId);
  const isBack = Boolean(state.withPeople) && conversation.status === 'pending';
  if (!isBack && isWithPeople(conversation, state, messages, auto)) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'with_people' }, durationMs: 0 });
    return;
  }
  if (isBack) {
    await giveBack(deps.db, team.id, conversationId);
    state = { ...state, withPeople: false, openReplies: 0, inHours: false };
  }
  // Back from people, the question to answer is whatever nobody replied to, even one Magpie saw before it handed over.
  const answeredUpTo = isBack ? newestId(messages.filter(isPublicReply)) : Math.max(state.lastMessageId, newestId(messages.filter(isFromPerson)));
  const fresh = messages.filter(message => isCustomerMessage(message) && message.id > answeredUpTo);
  if (fresh.length === 0) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'no_new_messages' }, durationMs: 0 });
    return;
  }
  await clearQuietCheck(deps.db, team.id, conversationId);
  const lastMessageId = newestId(fresh);
  const channel = conversation.meta.channel === EMAIL_CHANNEL ? 'email' : 'chat';
  // What the customer wrote, and what was read in their files.
  const wordsOf = () => fresh.flatMap(message => [message.content, ...(message.attachments ?? []).map(file => file.read)].filter(Boolean)).join('\n\n');
  let customerMessage = wordsOf();
  const attached = attachmentNames(fresh);
  const files = filesToRead(fresh, rules, Boolean(deps.transcribe));
  let filesUsd = 0;
  const soFar = ctx.soFar ?? {};
  Object.assign(soFar, { channel, mode: auto ? 'auto' : 'draft', customerMessage } satisfies TurnSoFar);
  // One record per customer turn, written right after the state that marks the messages as handled, so a retry
  // (which finds nothing fresh) never records the turn twice.
  const record = (facts: TurnFacts) =>
    recordTurn(deps.db, {
      teamId: team.id,
      runId,
      conversationId,
      inboxId: ctx.inboxId,
      channel,
      mode: auto ? 'auto' : 'draft',
      customerMessage,
      ...SKIPPED_TURN,
      ...facts,
      costUsd: (facts.costUsd ?? 0) + filesUsd,
    });
  // Opened before the state is saved, so a failed open retries the job. A chat left in Pending after a hand-off would
  // look like one given back to Magpie.
  const openForPeople = async () => {
    if (conversation.status === 'pending') await app.openConversation(team.accountId, conversationId);
  };
  const handedOff = (reason: HandoffReason) => recordHandoff(deps.db, { teamId: team.id, conversationId, inboxId: ctx.inboxId, reason });
  // Magpie steps away before it answers: a person takes the chat, and in Auto the customer reads the team's own
  // hand-off message if there is one. Saved with the state, so a retry sends each once.
  const handOver = async (reason: HandoffReason, note: string, facts: TurnFacts, label = true) => {
    await openForPeople();
    const message = auto && rules.handoff_message ? rules.handoff_message : null;
    state = { ...state, lastMessageId, handedOff: true, withPeople: true, pendingReply: message, pendingReplyDraftId: null, pendingReplyCounts: false, pendingNote: note };
    await saveConversationState(deps.db, team.id, conversationId, state);
    await record(facts);
    await handedOff(reason);
    if (message) {
      await sendAutoReply(deps, app, ids, conversationId, message, null, false, false);
      state = { ...state, pendingReply: null, autoReplies: (state.autoReplies ?? 0) + 1 };
      await saveConversationState(deps.db, team.id, conversationId, state);
    }
    await postNote(deps, app, ids, conversationId, note);
    await saveConversationState(deps.db, team.id, conversationId, { ...state, pendingNote: null });
    if (label) await applyLabels(deps, app, { ...ids, conversationId }, [NEEDS_HUMAN]);
  };

  // Only files, and none that Magpie can read: a person looks at them.
  const handOverFiles = async () => {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'nothing_to_read', attached }, durationMs: 0 });
    const note = `The customer sent ${attached ?? 'something without text'}. Magpie can't read it, so a person needs to look.`;
    await handOver('unreadable_file', note, { outcome: 'handed_off', handoff: true, labels: [NEEDS_HUMAN] });
  };
  if (!customerMessage && files.length === 0) return handOverFiles();

  if ((await monthSpend(deps.db, team.id)) >= team.monthlyCapUsd) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'monthly_limit', capUsd: team.monthlyCapUsd }, durationMs: 0 });
    if (mode === 'auto') {
      const note = `Magpie reached this month's limit of $${team.monthlyCapUsd}, so a person needs to answer.`;
      await handOver('spending_limit', note, { outcome: 'monthly_limit', handoff: true, labels: [NEEDS_HUMAN] });
      return;
    }
    await saveConversationState(deps.db, team.id, conversationId, { ...state, lastMessageId });
    await record({ outcome: 'monthly_limit' });
    return;
  }

  // The team's credits are used up. Drafts don't count, so they go on.
  if (auto && conversation.meta.plan_covers === false) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'plan_limit' }, durationMs: 0 });
    const note = "Your credits are used up, so a person needs to answer. An admin can get more in Billing.";
    await handOver('plan_limit', note, { outcome: 'plan_limit', handoff: true, labels: [NEEDS_HUMAN] });
    return;
  }

  // The conversation already spent its cap: a person takes it from here, and the brain is not asked.
  const capUsd = team.conversationCapUsd;
  const spentUsd = capUsd === null ? 0 : await conversationSpend(deps.db, team.id, conversationId);
  if (capUsd !== null && spentUsd >= capUsd) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'conversation_cap', capUsd, spentUsd }, durationMs: 0 });
    await handOver('spending_limit', conversationCapNote(capUsd), { outcome: 'conversation_cap', handoff: true, labels: [NEEDS_HUMAN] });
    return;
  }

  // A teammate who gives a conversation to Magpie decides for it, whatever the channel is set to.
  const isAssigned = conversation.meta.assignee_type === 'AgentBot';
  const leaves = isAssigned ? null : reasonToLeave(rules, conversation, Boolean(state.inHours));
  if (leaves) {
    await recordStep(deps.db, { runId, name: 'skip', output: leaves, durationMs: 0 });
    await openForPeople();
    await saveConversationState(deps.db, team.id, conversationId, { ...state, lastMessageId, handedOff: true, withPeople: true });
    await record({ outcome: 'no_reply' });
    return;
  }
  state = { ...state, inHours: true };

  if (files.length > 0) {
    const readStart = Date.now();
    const language = spokenLanguage(conversation.additional_attributes?.browser_language);
    const chat = { teamId: team.id, accountId: team.accountId, conversationId, language, history: transcriptOf(messages) };
    await readFiles({ db: deps.db, brain, app, transcribe: deps.transcribe }, chat, files, async costUsd => {
      filesUsd += costUsd;
      await addRunCost(deps.db, runId, costUsd);
    });
    customerMessage = wordsOf();
    soFar.customerMessage = customerMessage;
    const output = { files: files.length, read: files.filter(file => file.read).length, costUsd: filesUsd.toFixed(5) };
    await recordStep(deps.db, { runId, name: 'read_files', output, durationMs: Date.now() - readStart });
    if (!customerMessage) return handOverFiles();
  }
  const connections = deps.apps ? await connectionsForTurn({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps }, team.id) : [];
  // A 6-digit code the customer typed back proves the email is theirs, for this conversation.
  const verification = await checkCode(deps.db, team.id, conversationId, fresh.map(message => message.content ?? ''));
  const verify = await verificationState(deps.db, team.id, conversationId);
  const base = customerOf(conversation);
  const contact = await contactOf(app, team.accountId, conversation);
  const prepared = await prepareTurn(
    { db: deps.db, brain, app },
    { teamId: team.id, accountId: team.accountId, state: 'live', inboxId: ctx.inboxId, history: historyOf(messages), contact, conversation },
  );
  const { train } = prepared;
  const known = verify.verifiedEmail ? { ...base, email: verify.verifiedEmail, verified: true } : base;
  const memories = rememberedFacts(contact, known);
  const facts = [...prepared.facts, ...memories];
  const customer = { ...known, facts };
  if (prepared.detection) {
    state = await recordAttributes(deps, app, { ...ids, conversationId }, state, conversation, prepared);
  }
  await recordStep(deps.db, {
    runId,
    name: 'escalation',
    output: {
      rule: prepared.rule ? { id: prepared.rule.id, name: prepared.rule.name, because: prepared.rule.because } : null,
      skipped: prepared.skipped,
    },
    durationMs: 0,
  });
  if (prepared.rule) {
    await recordUsesSafely(deps.db, team.id, conversationId, [{ kind: 'rule', itemId: prepared.rule.id }]);
    const { rule } = prepared;
    const stepped = `rule "${rule.name}" matched (${rule.because})`;
    if (rule.action.kind === 'stay_silent') {
      await openForPeople();
      const note = `Magpie stayed out of this chat: ${stepped}.`;
      state = { ...state, lastMessageId, handedOff: true, withPeople: true, pendingNote: note };
      await saveConversationState(deps.db, team.id, conversationId, state);
      await record({ outcome: 'rule_hand_off', engine: 'rule' });
      await postNote(deps, app, ids, conversationId, note);
      await saveConversationState(deps.db, team.id, conversationId, { ...state, pendingNote: null });
      return;
    }
    const note = await routeByRule(app, { ...ids, conversationId }, rule.action, prepared.teams, stepped);
    await applyLabels(deps, app, { ...ids, conversationId }, [NEEDS_HUMAN]);
    await handOver('team_rule', note, { outcome: 'rule_hand_off', engine: 'rule', handoff: true, labels: [NEEDS_HUMAN] }, false);
    return;
  }
  // A rule might have wanted this chat and nobody could tell, so a person decides. A draft gets read by one anyway.
  if (auto && prepared.unchecked.length > 0) {
    const names = prepared.unchecked.map(name => `"${name}"`).join(', ');
    const note = `Magpie couldn't check your escalation rules (${names}), so a person needs to look.`;
    await handOver('other', note, { outcome: 'handed_off', handoff: true, labels: [NEEDS_HUMAN] });
    return;
  }

  // Enough answers of its own and the customer is still writing: that's for a person. After the rules, so a
  // rule's team and priority still count.
  if (auto && (state.openReplies ?? 0) >= rules.max_replies) {
    await recordStep(deps.db, { runId, name: 'skip', output: { reason: 'reply_limit', limit: rules.max_replies }, durationMs: 0 });
    const note = `Magpie answered ${rules.max_replies} times and the customer is still writing. Over to you.`;
    await handOver('reply_limit', note, { outcome: 'handed_off', handoff: true, labels: [NEEDS_HUMAN] });
    return;
  }

  const appsDeps = deps.apps ? { db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps } : undefined;
  const lookups = appsDeps ? await lookupsForTurn(appsDeps, team.id, customer, { turn: { conversationId, runId, messageId: lastMessageId } }) : undefined;
  const refunds = { teamId: team.id, conversationId, runId, customer, messages, lastMessageId, appTeams: prepared.teams };
  const hasStripe = connections.some(connection => connection.provider === 'stripe');
  const actions = appsDeps && hasStripe ? await actionsForTurn(appsDeps, refunds) : undefined;
  const brainStart = Date.now();
  const result = await brain.runTurn({
    train,
    team_id: String(team.id),
    customer,
    history: historyOf(messages),
    connections,
    lookups,
    actions,
    can_verify_email: Boolean(deps.verificationEmails) && verify.codesSent < MAX_CODES_PER_CONVERSATION,
    verification,
    channel,
    budget: capUsd === null ? null : { spent_usd: (spentUsd + filesUsd).toFixed(5), cap_usd: capUsd.toFixed(2) },
  });
  soFar.engine = result.engine;
  if (appsDeps && actions && !result.handoff && result.stopped !== 'budget') {
    const finished = await finishReply(appsDeps, refunds, result.reply);
    result.reply = finished.reply;
    result.handoff = finished.handoff;
  }
  await recordUsesSafely(deps.db, team.id, conversationId, usesOf(result));
  const tokensIn = (result.tokens.input_tokens ?? 0) + (result.tokens.cached_input_tokens ?? 0);
  const tokensOut = result.tokens.output_tokens ?? 0;
  await recordStep(deps.db, {
    runId,
    name: 'brain',
    input: {
      messageIds: fresh.map(message => message.id),
      apps: connections.map(connection => connection.provider),
      lookups: (lookups?.tools ?? []).map(tool => tool.name),
      verified: customer.verified,
      facts: facts.length,
      memories: memories.length,
      verification,
    },
    output: {
      reply: result.reply,
      sources: (result.sources ?? []).map(source => source.id),
      check: result.check ?? null,
      guard: result.guard ?? null,
      maskedMessages: result.masked_messages ?? 0,
      tools: result.tools.map(tool => tool.name),
      proposals: result.proposals,
      handoff: result.handoff,
      procedure: result.procedure?.title ?? null,
      seconds: result.seconds,
      costUsd: result.cost_usd,
    },
    durationMs: Date.now() - brainStart,
    tokensIn,
    tokensOut,
  });
  await addRunCost(deps.db, runId, Number(result.cost_usd ?? 0));
  const brainTurn = {
    engine: result.engine,
    costUsd: Number(result.cost_usd ?? 0),
    tokensIn,
    tokensOut,
    seconds: result.seconds,
    reply: result.reply,
    matched: result.matched,
    tools: result.tool_results,
    sources: result.sources ?? [],
    check: result.check ?? null,
    usage: result.usage,
  } satisfies Partial<TurnRecord>;

  // The brain stopped mid-turn because this turn would pass the conversation's cap: a person takes over.
  if (result.stopped === 'budget') {
    await handOver('spending_limit', conversationCapNote(capUsd ?? spentUsd), { ...brainTurn, outcome: 'budget_stop', handoff: true, labels: [NEEDS_HUMAN] });
    return;
  }
  // Nothing in the knowledge backed this answer, and it went to people or went unanswered: the team can fill it in.
  if ((result.sources ?? []).length === 0 && (result.handoff || !result.reply)) {
    const newest = fresh.findLast(message => message.content);
    await recordGap(deps.db, team.id, { conversationId, runId, question: newest?.content ?? '' });
  }

  // Writing an answer takes a while. When people stepped in or Auto went off meanwhile, the answer becomes a draft.
  if (auto) {
    const change = await changeSinceStart(deps.db, app, team, { conversationId, inboxId: ctx.inboxId, wasPending: conversation.status === 'pending', newestSeen: newestId(messages) });
    if (change) {
      auto = false;
      await recordStep(deps.db, { runId, name: 'not_sent', output: { reason: change }, durationMs: 0 });
    }
  }

  const named = result.handoff ? prepared.teams.find(candidate => candidate.name === result.handoff!.team) : undefined;
  if (auto && named) await assignNamedTeam(deps, app, { ...ids, conversationId }, named);
  const holdBack = auto ? reasonToHoldBack(result) : null;
  const goesToPeople = Boolean(result.handoff) || holdBack !== null;
  const labels = holdBack === null ? (result.labels ?? []) : [...new Set([...(result.labels ?? []), NEEDS_HUMAN])].sort();
  await applyLabels(deps, app, { ...ids, conversationId }, labels);

  // Save first, so a retry never sends these messages to the brain twice.
  const draftId = await saveDraft(deps.db, {
    teamId: team.id,
    conversationId,
    runId,
    reply: result.reply,
    proposals: result.proposals,
    handoff: result.handoff,
    sources: result.sources ?? [],
    factCheck: result.check ?? null,
    handoffNote: result.handoff_note ?? null,
    guard: result.guard ?? null,
    verificationEmail: result.verification_email ?? null,
  });
  const sendsAnswer = auto && holdBack === null;
  // The team's own hand-off message replaces Magpie's words. When those were held back the customer still hears that a
  // person takes over.
  const handoffMessage = auto && goesToPeople ? rules.handoff_message || (holdBack === null ? null : HELD_BACK_MESSAGE) : null;
  const outgoing = handoffMessage ?? (sendsAnswer ? result.reply : null);
  const sentDraftId = sendsAnswer ? draftId : null;
  state = {
    ...state,
    lastMessageId,
    // Once handed off, always counted as handed off, even after Magpie gets the conversation back.
    handedOff: state.handedOff || goesToPeople,
    withPeople: goesToPeople,
    pendingReply: outgoing,
    pendingReplyDraftId: outgoing ? sentDraftId : null,
    // Telling the customer that a person takes over isn't an answer, so it doesn't use the plan.
    pendingReplyCounts: Boolean(outgoing) && !goesToPeople,
    pendingNote: withAttachmentNote(sendsAnswer ? (result.handoff ? handoffNote(result) : null) : draftNote(result, runId, holdBack), attached),
  };
  // People answer drafts and handoffs, so those belong in their Open view. An answer Magpie sent stays where it is.
  if (!sendsAnswer || result.handoff) await openForPeople();
  await saveConversationState(deps.db, team.id, conversationId, state);
  await record({ ...brainTurn, outcome: outcomeOf(result, auto, holdBack), handoff: Boolean(result.handoff), labels });
  if (goesToPeople) await handedOff(result.handoff ? reasonOf(result) : 'held_back');

  if (outgoing) {
    const isRefundStep = result.tools.some(tool => REFUND_TOOLS.includes(tool.name) && !tool.refused);
    const sources = rules.show_sources && conversation.meta.channel === WEBSITE_CHANNEL && !goesToPeople ? shownSources(result) : [];
    await sendAutoReply(deps, app, ids, conversationId, outgoing, sentDraftId, !isRefundStep, state.pendingReplyCounts, sources);
    state = { ...state, pendingReply: null, pendingReplyDraftId: null, pendingReplyCounts: false, autoReplies: (state.autoReplies ?? 0) + 1 };
    await saveConversationState(deps.db, team.id, conversationId, state);
    if (sendsAnswer && result.verification_email) await emailCode(deps, app, ids, conversationId, result.verification_email);
  }
  if (state.pendingNote) {
    await postNote(deps, app, ids, conversationId, state.pendingNote);
    await saveConversationState(deps.db, team.id, conversationId, { ...state, pendingNote: null });
  }
  if (sendsAnswer && !result.handoff && ctx.inboxId !== null && rules.quiet_action === 'review') {
    await scheduleQuietCheck(deps.db, { teamId: team.id, conversationId, inboxId: ctx.inboxId, minutes: rules.quiet_minutes });
  }
}

// A rule that hands off picks the team and priority. Returns the note for whoever takes the chat.
async function routeByRule(
  app: AppClient,
  ids: { accountId: number; conversationId: number },
  action: Extract<RuleAction, { kind: 'hand_off' }>,
  teams: AppTeam[],
  matched: string,
): Promise<string> {
  const target = teams.find(candidate => candidate.id === action.team_id);
  if (target) await app.assignTeam(ids.accountId, ids.conversationId, target.id);
  if (action.priority) await app.setPriority(ids.accountId, ids.conversationId, action.priority);
  if (target) return `Magpie handed this to ${target.name}: ${matched}.`;
  if (action.team_id === null) return `Magpie handed this over: ${matched}.`;
  return `Magpie handed this over: ${matched}. The team in this rule no longer exists, so no team was assigned.`;
}

// Magpie named a team in its own hand-off. A failure is recorded; the hand-off note still goes out.
async function assignNamedTeam(
  deps: TurnDeps,
  app: AppClient,
  ids: { accountId: number; runId: number; conversationId: number },
  target: AppTeam,
): Promise<void> {
  const start = Date.now();
  let error: string | null = null;
  try {
    await app.assignTeam(ids.accountId, ids.conversationId, target.id);
  } catch (failure) {
    error = (failure as Error).message;
  }
  await recordStep(deps.db, {
    runId: ids.runId,
    name: 'assign_team',
    output: { team: target.name, ...(error ? { error } : {}) },
    durationMs: Date.now() - start,
  });
}

// Adds Magpie's labels to the conversation's own, never removing one a teammate set. A failure is recorded; the
// turn goes on.
export async function applyLabels(
  deps: TurnDeps,
  app: AppClient,
  ids: { accountId: number; runId: number; conversationId: number },
  labels: string[],
): Promise<void> {
  if (labels.length === 0) return;
  const start = Date.now();
  let output: Record<string, unknown>;
  try {
    const current = await app.listConversationLabels(ids.accountId, ids.conversationId);
    const added = [...new Set(labels)].filter(label => !current.includes(label)).sort();
    if (added.length > 0) await app.setConversationLabels(ids.accountId, ids.conversationId, [...new Set([...current, ...added])].sort());
    output = { added };
  } catch (failure) {
    output = { error: (failure as Error).message };
  }
  await recordStep(deps.db, { runId: ids.runId, name: 'labels', output, durationMs: Date.now() - start });
}

// Saves what Magpie detected and writes it to the conversation's custom attributes in the app. A failure writing
// there is recorded in the step; it never stops the turn.
async function recordAttributes(
  deps: TurnDeps,
  app: AppClient,
  ids: { teamId: number; accountId: number; runId: number; conversationId: number },
  state: ConversationState,
  conversation: AppConversation,
  prepared: PreparedTurn,
): Promise<ConversationState> {
  const start = Date.now();
  const detection = prepared.detection!;
  const before = state.attributes ?? {};
  const merged = { ...before, ...prepared.attributes };
  const current = conversation.custom_attributes ?? {};
  // Compared with what the inbox has, so a write that failed is tried again on the next turn.
  const changed = Object.entries(prepared.attributes).some(([key, value]) => current[`magpie_${key}`] !== value);
  let writeError: string | null = null;
  let next = state;
  if (changed) {
    next = { ...state, attributes: merged };
    await saveConversationState(deps.db, ids.teamId, ids.conversationId, next);
    try {
      const written = Object.fromEntries(Object.entries(prepared.attributes).map(([key, value]) => [`magpie_${key}`, value]));
      await app.setConversationAttributes(ids.accountId, ids.conversationId, { ...conversation.custom_attributes, ...written });
    } catch (error) {
      writeError = (error as Error).message;
    }
  }
  await recordStep(deps.db, {
    runId: ids.runId,
    name: 'attributes',
    input: { attributes: Object.keys(prepared.attributes), costUsd: detection.costUsd },
    output: { values: prepared.attributes, error: detection.error, ...(writeError ? { writeError } : {}) },
    durationMs: Date.now() - start,
  });
  await addRunCost(deps.db, ids.runId, detection.costUsd);
  return next;
}

// The code goes out once the reply telling the customer about it has. A failure is recorded; the customer can ask again.
export async function emailCode(
  deps: { db: Db },
  app: AppClient,
  ids: { teamId: number; accountId: number; runId?: number },
  conversationId: number,
  email: string,
): Promise<void> {
  try {
    const sent = await sendCode(deps.db, app, ids, conversationId, email);
    if (ids.runId) await recordStep(deps.db, { runId: ids.runId, name: 'verification_code', output: { sent }, durationMs: 0 });
  } catch (error) {
    if (ids.runId) await recordStep(deps.db, { runId: ids.runId, name: 'verification_code', output: { sent: false, error: (error as Error).message }, durationMs: 0 });
  }
}

// How a turn the brain answered ended. A hand-off is never recorded as held back.
function outcomeOf(result: BrainTurnResult, auto: boolean, holdBack: string | null): TurnRecord['outcome'] {
  if (result.handoff) return 'handed_off';
  if (auto) return holdBack === null ? 'replied' : 'held_back';
  return result.reply ? 'drafted' : 'no_reply';
}

// Why Magpie won't send this reply on its own, or null when it may.
export function reasonToHoldBack(result: BrainTurnResult): string | null {
  if (!result.reply) return 'there is no reply';
  if (!result.check) return "the reply wasn't checked";
  if (!result.check.passed) return "the fact check found something that isn't in your knowledge";
  if (result.guard?.flagged) return 'the message looks like an attempt to steer Magpie';
  if (result.proposals.length > 0) return 'it involves a refund';
  return null;
}

async function sendAutoReply(
  deps: TurnDeps,
  app: AppClient,
  ids: { teamId: number; accountId: number; runId: number },
  conversationId: number,
  reply: string,
  draftId: number | null,
  usesLimit: boolean,
  isAnswer = false,
  sources: ShownSource[] = [],
): Promise<void> {
  const sendStart = Date.now();
  await app.sendReply(ids.accountId, conversationId, reply, sources, isAnswer);
  await recordAutoReply(deps, ids, conversationId, reply, draftId, usesLimit, Date.now() - sendStart);
}

async function recordAutoReply(
  deps: TurnDeps,
  ids: { teamId: number; runId: number },
  conversationId: number,
  reply: string,
  draftId: number | null,
  usesLimit: boolean,
  durationMs: number,
): Promise<void> {
  if (draftId !== null) {
    await closeDraft(deps.db, { teamId: ids.teamId, draftId, status: 'sent', sentContent: reply, actedBy: 'Magpie', sentBy: 'magpie' });
  }
  await countAutoReply(deps.db, ids.teamId, conversationId, usesLimit);
  await recordStep(deps.db, { runId: ids.runId, name: 'auto_send', durationMs });
}

// Magpie answered the words, so the person reading along should know there was more.
function withAttachmentNote(note: string | null, attached: string | null): string | null {
  if (!attached) return note;
  const line = `The customer also sent ${attached}, which Magpie couldn't read.`;
  return note ? `${note}\n\n${line}` : line;
}

// " to Billing", or nothing when the account has no team to name.
function toTeam(team: string | null): string {
  return team ? ` to ${team}` : '';
}

function handoffNote(result: BrainTurnResult): string {
  const lines = [`Magpie answered and suggests handing off${toTeam(result.handoff!.team)}: ${result.handoff!.reason}`];
  if (result.handoff_note) lines.push('', `For the person taking over: ${result.handoff_note}`);
  return lines.join('\n');
}

async function postNote(
  deps: TurnDeps,
  app: AppClient,
  ids: { accountId: number; runId: number },
  conversationId: number,
  note: string,
): Promise<void> {
  const noteStart = Date.now();
  await app.createPrivateNote(ids.accountId, conversationId, note);
  await recordStep(deps.db, { runId: ids.runId, name: 'post_note', durationMs: Date.now() - noteStart });
}

// Only a widget identity check or the email channel's sender counts as verified. Never the message text.
// A customer is signed in when the widget's identity check passed, or when a channel other than the website widget
// gave them an identifier (the team's own server sets it there). On the widget a visitor can send any identifier
// without the identity check, so an identifier alone proves nothing.
export function isSignedIn(conversation: AppConversation): boolean {
  if (conversation.meta.hmac_verified === true) return true;
  return conversation.meta.channel !== WEB_WIDGET_CHANNEL && Boolean(conversation.meta.sender?.identifier);
}

function fitsAudience(audience: Audience, conversation: AppConversation): boolean {
  if (audience === 'everyone') return true;
  return isSignedIn(conversation) === (audience === 'signed_in');
}

// Business hours only mean something on a channel that has them on; without them Magpie answers at any time.
function fitsHours(hours: Hours, isOpen: boolean | null | undefined): boolean {
  if (hours === 'anytime' || isOpen === null || isOpen === undefined) return true;
  return hours === 'business_hours' ? isOpen : !isOpen;
}

// Why Magpie leaves this chat to people from the start, or null when it's one to answer.
function reasonToLeave(rules: ChannelRules, conversation: AppConversation, wasInHours: boolean): Record<string, string> | null {
  if (!fitsAudience(rules.audience, conversation)) return { reason: 'audience', audience: rules.audience };
  if (!wasInHours && !fitsHours(rules.hours, conversation.meta.inbox_open)) return { reason: 'hours', hours: rules.hours };
  return null;
}

// The pages an answer came from, for the customer. Only ones with a public address, each once.
function shownSources(result: BrainTurnResult): ShownSource[] {
  const byUrl = new Map((result.sources ?? []).flatMap(({ title, url }) => (url?.startsWith('https://') ? [[url, { title, url }] as const] : [])));
  return [...byUrl.values()].slice(0, MAX_SHOWN_SOURCES);
}

export function customerOf(conversation: AppConversation): {
  id: string;
  name: string;
  email: string | null;
  verified: boolean;
} {
  const sender = conversation.meta.sender ?? {};
  const email = sender.email ?? null;
  const verified = Boolean(email) && (conversation.meta.hmac_verified === true || conversation.meta.channel === EMAIL_CHANNEL);
  return { id: String(sender.id ?? `conversation-${conversation.id}`), name: sender.name || 'Customer', email, verified };
}

export function draftNote(result: BrainTurnResult, runId: number, heldBack: string | null = null): string {
  const lines = [`Magpie draft (run #${runId}):`, '', result.reply ?? '(no reply)'];
  if (heldBack) lines.push('', `Not sent on its own because ${heldBack}.`);
  if (result.verification_email) lines.push('', `Sending this reply also emails a 6-digit code to ${result.verification_email}.`);
  if (result.check && !result.check.passed) {
    lines.push('', 'Check before sending. Not found in your knowledge:', ...result.check.unsupported.map(claim => `- ${claim}`));
  }
  if (result.sources?.length) {
    lines.push('', 'Sources:', ...result.sources.map(source => `- ${source.title}${source.url ? ` (${source.url})` : ''}`));
  }
  for (const proposal of result.proposals) {
    const who = proposal.approval === 'staff_approves' ? 'needs a teammate to approve' : 'needs the customer to confirm';
    lines.push('', `Proposed refund: ${proposal.amount} for ${proposal.charge_id}, ${who}.`);
  }
  if (result.handoff) {
    lines.push('', `Suggested handoff${toTeam(result.handoff.team)}: ${result.handoff.reason}`);
    if (result.handoff_note) lines.push('', `For the person taking over: ${result.handoff_note}`);
  }
  return lines.join('\n');
}

// The conversation as the customer saw it: customer messages and replies sent to them, oldest first. Private notes
// (Magpie's own drafts included) and activity messages stay out. A file Magpie couldn't open is named.
export function transcriptOf(messages: AppMessage[]): Array<{ role: 'customer' | 'agent'; content: string }> {
  return messages
    .filter(message => !message.private && (isCustomerMessage(message) || isOutgoing(message)))
    .map(message => ({ role: isCustomerMessage(message) ? ('customer' as const) : ('agent' as const), content: messageText(message) }))
    .filter(message => message.content);
}

// The same for the engine, which needs it to end on the customer, so a trailing reply is dropped.
export function historyOf(messages: AppMessage[]): Array<{ role: 'customer' | 'agent'; content: string }> {
  const history = transcriptOf(messages);
  while (history.length > 0 && history[history.length - 1]!.role === 'agent') history.pop();
  return history;
}

// The messages API returns message_type as a number (0 = incoming, 1 = outgoing) and the webhook as a string.
export function isCustomerMessage(message: AppMessage): boolean {
  return (message.message_type === 0 || message.message_type === 'incoming') && !message.private;
}

export function isPublicReply(message: AppMessage): boolean {
  return isOutgoing(message) && !message.private;
}

// A reply a teammate wrote, which answers everything the customer sent before it.
function isFromPerson(message: AppMessage): boolean {
  return isPublicReply(message) && message.sender?.type === 'user';
}

export const newestId = (messages: AppMessage[]): number => Math.max(0, ...messages.map(message => message.id));

// Pending is Magpie's list and Open is the team's. In Open, people have the conversation once Magpie handed it over. In
// Auto mode they also have it when someone is assigned or already answered, so Magpie never talks over a teammate.
function isWithPeople(conversation: AppConversation, state: ConversationState, messages: AppMessage[], auto: boolean): boolean {
  if (conversation.status === 'pending') return false;
  if (state.withPeople) return true;
  return auto && (conversation.meta.assignee_type === 'User' || messages.some(isFromPerson));
}

// Why an answer written in Auto shouldn't go out anymore, or null when nothing changed while Magpie wrote it.
async function changeSinceStart(
  db: Db,
  app: AppClient,
  team: Team,
  turn: { conversationId: number; inboxId: number | null; wasPending: boolean; newestSeen: number },
): Promise<'auto_off' | 'teammate_replied' | 'teammate_took_over' | null> {
  const teamNow = await findTeam(db, team.id);
  const isPaused = (await getFlag(db, 'auto_paused')) || (await getFlag(db, 'all_paused'));
  if (!teamNow || isPaused || (await modeForTurn(db, teamNow, turn.inboxId ?? undefined)) !== 'auto') return 'auto_off';
  const messages = await app.listMessages(team.accountId, turn.conversationId);
  if (messages.some(message => isFromPerson(message) && message.id > turn.newestSeen)) return 'teammate_replied';
  const conversation = await app.getConversation(team.accountId, turn.conversationId);
  return turn.wasPending && conversation.status === 'open' ? 'teammate_took_over' : null;
}

function isOutgoing(message: AppMessage): boolean {
  return message.message_type === 1 || message.message_type === 'outgoing';
}

// The guidelines, procedure and sources a reply used, for the Used / Solved / Handed off columns.
// Stats are a nice-to-have: a failed write is logged and never fails or retries the customer's turn.
async function recordUsesSafely(
  db: Db,
  teamId: number,
  conversationId: number,
  uses: Array<{ kind: UseKind; itemId: string }>,
): Promise<void> {
  try {
    await recordUses(db, teamId, conversationId, uses);
  } catch (error) {
    console.error(`[turn] couldn't record uses for conversation ${conversationId}:`, error);
  }
}

// Lookups count under their own name. A team's other tools (their Linear ones) all count under call_linear.
function toolUseId(name: string): string {
  if (name.startsWith(TOOL_PREFIX)) return name;
  return (TOOL_NAMES as readonly string[]).includes(name) ? name : 'call_linear';
}

function usesOf(result: BrainTurnResult): Array<{ kind: UseKind; itemId: string }> {
  return [
    ...(result.guidance ?? []).map(itemId => ({ kind: 'guidance' as const, itemId })),
    ...(result.procedure ? [{ kind: 'procedure' as const, itemId: result.procedure.id }] : []),
    ...(result.sources ?? []).map(source => ({ kind: 'source' as const, itemId: source.id })),
    ...[...new Set((result.tools ?? []).map(tool => toolUseId(tool.name)))].map(itemId => ({ kind: 'tool' as const, itemId })),
  ];
}
