import { createHash } from 'node:crypto';
import type { AppsDeps } from '../apps.js';
import type { Db } from '../db.js';
import { changeRequest, ConnectorError, sendChange, UnsureError, type ChangeRequest, type ConnectorTool } from '../lookups/custom.js';
import { EMAIL, fill, type Values } from '../lookups/inputs.js';
import { actionsPaused } from '../trust.js';
import { dayOf, FIRST_REMINDER_MS, nameOf, titleOf, type ToolAnswer } from './gate.js';
import { actionHolding, actionsIn, createAction, lastActionOn, move, UNFINISHED, WAITING, type Action, type ActionStatus } from './store.js';

// A change in a team's own system, such as cancelling an order. Magpie only asks for it: a person sees exactly what
// would be sent, and it's sent when they approve.

export interface ChangeTurn {
  conversationId: number;
  runId: number;
  // The customer's newest message in this turn.
  messageId: number;
}

const DAY_MS = 24 * 60 * 60_000;
// Enough for a real request, and it keeps one chat from filling the team's list.
const MAX_WAITING = 3;
// Sending takes seconds, so one still going after this was cut off.
export const SENDING_CHECK_MS = 5 * 60_000;

const hash = (parts: unknown[]): string => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
const fingerprintOf = (connectorId: number, { method, url, body }: ChangeRequest): string => hash([connectorId, method, url, body]);

// Where a change stands, for Magpie to tell the customer.
function changeLine(action: Action): string {
  const name = `"${action.details.change?.name}"`;
  switch (action.status) {
    case 'awaiting_approval':
      return `The request ${name} is with a teammate, who reviews it within one business day. Don't say it's done or approved.`;
    case 'succeeded':
      return `The request ${name} was done on ${dayOf(action.statusSince)}.`;
    default:
      return `A teammate is taking care of the request ${name}. Don't say it's done.`;
  }
}

const isRecent = (action: Action, now: Date): boolean => action.status === 'succeeded' && now.getTime() - action.statusSince.getTime() < DAY_MS;

export async function changesIn(db: Db, teamId: number, conversationId: number, email: string, now = new Date()): Promise<string[]> {
  const mine = (await actionsIn(db, teamId, conversationId)).filter(action => action.kind === 'connector_change' && action.customerEmail === email);
  return mine.filter(action => UNFINISHED.includes(action.status) || isRecent(action, now)).map(changeLine);
}

function warningsFor(connector: ConnectorTool, request: ChangeRequest, email: string): string[] {
  // Someone can type another customer's number, and only a request with the email lets the API notice.
  const saysWho = [email, encodeURIComponent(email)].some(form => `${request.url} ${request.body ?? ''}`.includes(form));
  return connector.inputs.length > 0 && !saysWho ? [`Magpie can't tell whether this belongs to ${email}. Check before you approve.`] : [];
}

export async function proposeChange(
  deps: AppsDeps,
  pass: { teamId: number; email: string; turn?: ChangeTurn },
  connector: ConnectorTool,
  values: Values,
  now = new Date(),
): Promise<ToolAnswer> {
  const { db } = deps;
  const { teamId, email, turn } = pass;
  if (!turn) return { say: "This is a try-out, so nothing was sent to the team. Say a teammate reviews the request within one business day." };
  const handOff = (reason: string): ToolAnswer => ({ say: 'Say a teammate will look into it.', handoff: { team: null, reason } });
  if (await actionsPaused(db)) return handOff(`The customer asks for "${connector.name}", and Magpie isn't making changes right now.`);

  const request = await changeRequest(deps, teamId, connector.id, values);
  const fingerprint = fingerprintOf(connector.id, request);
  const targetId = hash([fingerprint, email]);
  const holding = await actionHolding(db, teamId, targetId);
  if (holding && (holding.status !== 'succeeded' || isRecent(holding, now))) return { say: changeLine(holding) };
  // It may have gone through, and only "Try again" on that card sends it in a way the team's system can recognize.
  const failed = await lastActionOn(db, teamId, targetId);
  if (failed?.status === 'failed') return handOff(`The customer asks again for "${connector.name}", and the last try failed. Look at that card before you send it again.`);
  const waiting = (await actionsIn(db, teamId, turn.conversationId)).filter(action => action.kind === 'connector_change' && WAITING.includes(action.status));
  if (waiting.length >= MAX_WAITING) return handOff(`The customer asked for ${waiting.length} changes that still wait for approval, and wants "${connector.name}" too.`);

  const { action } = await createAction(
    db,
    {
      kind: 'connector_change',
      status: 'awaiting_approval',
      connectorId: connector.id,
      teamId,
      conversationId: turn.conversationId,
      runId: turn.runId,
      targetId,
      customerEmail: email,
      details: { change: { name: connector.name, values: [[EMAIL, email], ...connector.inputs.map(({ name }): [string, string] => [name, values[name]!])], request }, warnings: warningsFor(connector, request, email) },
      fingerprint,
      proposedMessageId: turn.messageId,
      customerMessage: fill(connector.done_message ?? '', values),
      nextCheckAt: new Date(now.getTime() + FIRST_REMINDER_MS),
      tell: saved => [{ audience: 'team', content: approvalNote(saved), assignTeamId: connector.approver_team_id, needsPerson: true }],
    },
    now,
  );
  return { say: changeLine(action) };
}

// What goes into the change, for the note and the card.
export function shownValues(action: Action): Array<{ label: string; value: string }> {
  const labelOf = (name: string) => (name === EMAIL ? 'Customer' : name.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase()));
  return (action.details.change?.values ?? []).map(([name, value]) => ({ label: labelOf(name), value }));
}

function approvalNote(action: Action): string {
  return [
    `${titleOf(action)} needs approval.`,
    '',
    ...shownValues(action).map(({ label, value }) => `${label}: ${value}`),
    ...(action.details.warnings ?? []),
    'Next: approve or reject it on the card above the reply box.',
  ].join('\n');
}

// Approved, or tried again: sends it, and says how it went. Null when someone else got there first.
export async function makeChange(deps: AppsDeps, action: Action, actor: { id: number; name: string }, customerMessage: string | undefined, now: Date): Promise<Action | null> {
  const { db } = deps;
  const from: ActionStatus = action.status === 'failed' ? 'failed' : 'awaiting_approval';
  const decidedBy = { id: actor.id, name: actor.name };
  const { change } = action.details;
  const request = change && action.connectorId !== null ? await changeRequest(deps, action.teamId, action.connectorId, Object.fromEntries(change.values)).catch(notConnector) : null;
  if (!request || fingerprintOf(action.connectorId!, request) !== action.fingerprint) {
    const reason = 'The connector was changed, turned off or removed since Magpie asked for this.';
    const tell = [{ audience: 'team' as const, content: `${titleOf(action)} stopped. ${reason} Take over from here: the customer is waiting for an answer.`, needsPerson: true }];
    return move(db, action.id, { from, to: 'blocked', actor: actor.name, now, decidedBy, reason, tell });
  }
  // Saved before it's sent, so a second click or a crash can't send it twice.
  const sending = await move(db, action.id, { from, to: 'settling', actor: actor.name, now, decidedBy, customerMessage, nextCheckAt: new Date(now.getTime() + SENDING_CHECK_MS) });
  if (!sending) return null;
  try {
    await sendChange(deps, action.teamId, action.connectorId!, request, `magpie-${action.id}`);
  } catch (error) {
    if (!(error instanceof ConnectorError)) throw error;
    return failChange(db, sending, error instanceof UnsureError ? `${error.message} It may have gone through, so check there before you try again.` : `${error.message} Nothing changed.`, now);
  }
  return move(db, action.id, {
    from: 'settling',
    to: 'succeeded',
    actor: 'Magpie',
    now,
    tell: [
      ...(sending.customerMessage ? [{ audience: 'customer' as const, content: sending.customerMessage }] : []),
      { audience: 'team', content: `${actor.name} approved ${nameOf(action)}, and it's done.` },
    ],
  });
}

const notConnector = (error: unknown): null => {
  if (error instanceof ConnectorError) return null;
  throw error;
};

export async function failChange(db: Db, action: Action, reason: string, now: Date): Promise<Action | null> {
  return move(db, action.id, {
    from: 'settling',
    to: 'failed',
    actor: 'Magpie',
    now,
    reason,
    tell: [{ audience: 'team', content: `${titleOf(action)} didn't go through. ${reason} The customer hasn't been told.`, priority: 'high', needsPerson: true }],
  });
}
