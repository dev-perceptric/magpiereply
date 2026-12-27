import type { AppsDeps } from '../apps.js';
import type { AppMessage } from '../chatwoot.js';
import { signPass } from '../pass.js';
import { amountOf, statusLine, type ActionPass } from './gate.js';
import { mentionsAmount } from './money.js';
import { actionsIn, markAsked, refundSettings, UNFINISHED, type Action } from './store.js';

// What a turn needs to know about refunds: before the brain answers, and once it has.

export const PASS_LABEL = 'action-pass';
// Asked this often without a clear answer, a person takes over.
const MAX_ASKS = 2;

export interface TurnActions {
  url: string;
  token: string;
  // Whether the customer can answer something: a question that reached them, or a refund they may still call off.
  can_answer: boolean;
  // Where this customer's refunds in the conversation stand.
  open: string[];
}

export interface TurnContext {
  teamId: number;
  conversationId: number;
  runId: number;
  customer: { email: string | null; verified: boolean };
  messages: AppMessage[];
  lastMessageId: number;
  appTeams: Array<{ id: number; name: string }>;
}

const isPublicReply = (message: AppMessage): boolean => (message.message_type === 1 || message.message_type === 'outgoing') && !message.private;

// The question counts once a message naming the amount reached the customer, whoever sent it: Magpie, or a teammate
// who edited the draft or wrote their own.
async function noteQuestions(deps: AppsDeps, action: Action, messages: AppMessage[]): Promise<Action> {
  const asks = messages.filter(message => message.id > action.proposedMessageId && isPublicReply(message) && mentionsAmount(message.content ?? '', action.amountMinor, action.currency));
  if (asks.length === 0) return action;
  const askedMessageId = action.askedMessageId ?? asks[0]!.id;
  const timesAsked = Math.max(action.timesAsked, asks.length);
  await markAsked(deps.db, action.id, askedMessageId, timesAsked);
  return { ...action, askedMessageId, timesAsked };
}

// Undefined when the team hasn't turned refunds on, or the customer hasn't proved who they are.
export async function actionsForTurn(deps: AppsDeps, turn: TurnContext): Promise<TurnActions | undefined> {
  const { email, verified } = turn.customer;
  if (!verified || !email) return undefined;
  const settings = await refundSettings(deps.db, turn.teamId);
  if (!settings.enabled) return undefined;

  const mine = (await actionsIn(deps.db, turn.teamId, turn.conversationId)).filter(action => action.kind === 'stripe_refund' && action.customerEmail === email && UNFINISHED.includes(action.status));
  const open = await Promise.all(mine.map(action => (action.status === 'awaiting_customer' ? noteQuestions(deps, action, turn.messages) : action)));
  const pass: ActionPass = {
    teamId: turn.teamId,
    conversationId: turn.conversationId,
    runId: turn.runId,
    email,
    messageId: turn.lastMessageId,
    handoffTeam: turn.appTeams.find(team => team.id === settings.approverTeamId)?.name ?? null,
  };
  return {
    // INTERNAL_URL is this service's address on the servers' private network; the public one works too.
    url: new URL('/actions', deps.env.INTERNAL_URL || deps.publicUrl).toString(),
    token: signPass(deps.encryptionKey, PASS_LABEL, pass),
    can_answer: open.some(action => action.status !== 'awaiting_customer' || action.askedMessageId !== null),
    open: open.map(statusLine),
  };
}

export interface AfterReply {
  reply: string | null;
  // Set when the customer was asked often enough.
  handoff: { team: string | null; reason: string } | null;
}

// Makes sure a question that has to be asked names the amount, and stops asking after two tries.
export async function finishReply(deps: AppsDeps, turn: TurnContext, reply: string | null): Promise<AfterReply> {
  const waiting = (await actionsIn(deps.db, turn.teamId, turn.conversationId)).filter(
    action => action.status === 'awaiting_customer' && turn.customer.verified && action.customerEmail === turn.customer.email,
  );
  const tired = waiting.find(action => action.timesAsked >= MAX_ASKS);
  if (tired) {
    const settings = await refundSettings(deps.db, turn.teamId);
    const team = turn.appTeams.find(candidate => candidate.id === settings.approverTeamId)?.name ?? null;
    return { reply, handoff: { team, reason: `Magpie asked ${tired.timesAsked} times about the ${amountOf(tired)} refund and got no clear answer.` } };
  }
  const unasked = waiting.filter(action => action.askedMessageId === null && reply !== null && !mentionsAmount(reply, action.amountMinor, action.currency));
  if (unasked.length === 0) return { reply, handoff: null };
  const questions = unasked.map(action => `Reply YES to go ahead with the ${amountOf(action)} refund.`);
  return { reply: [reply, ...questions].join('\n\n'), handoff: null };
}
