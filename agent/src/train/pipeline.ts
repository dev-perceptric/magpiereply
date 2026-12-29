import type { BrainClient, BrainDetectRequest } from '../brain.js';
import type { AppClient, AppConversation } from '../chatwoot.js';
import type { Db } from '../db.js';
import { companyOf, customerFacts, customerValues, fieldDetailsOf, fieldLabels, type AppContact } from './customer-data.js';
import { brainTrainFrom, readTrainSections, type BrainTrain } from './for-brain.js';
import { firstMatch, mightMatch, type MatchedRule, type SkippedRule, type TurnFacts } from './escalation.js';
import type { TrainState } from './types.js';

// The most spam guidelines the brain's detect accepts.
export const MAX_SPAM_GUIDANCE = 20;
// The most team names the brain's hand-off tool accepts.
export const MAX_HANDOFF_TEAMS = 50;

export type PreparedTurn = {
  train: BrainTrain;
  facts: Array<{ label: string; value: string }>;
  attributes: Record<string, string>;
  detection: { costUsd: number; error: string | null } | null; // null when no attribute is on
  rule: MatchedRule | null; // the first escalation rule that matches, if any
  skipped: SkippedRule[]; // rules left out because a field they use is gone
  unchecked: string[]; // names of rules that might have matched, had the detection not failed
  teams: Team[]; // the account's teams, for rule and hand-off assignment
};

export type Team = { id: number; name: string };

// Everything Magpie works out about a turn before the brain answers: the Train settings (read once), what the
// customer's data says, and the values of the team's attributes. A failed detection never stops the turn.
export async function prepareTurn(
  deps: { db: Db; brain: BrainClient; app: Pick<AppClient, 'listTeams' | 'getCompany'> },
  input: {
    teamId: number;
    accountId: number;
    state: TrainState;
    inboxId: number | null;
    history: BrainDetectRequest['history'];
    contact: AppContact | null;
    conversation: AppConversation;
  },
): Promise<PreparedTurn> {
  const sections = await readTrainSections(deps.db, input.teamId, input.state);
  const teams = await deps.app.listTeams(input.accountId);
  const train = brainTrainFrom(sections, teams.slice(0, MAX_HANDOFF_TEAMS).map(team => team.name), input.inboxId);
  const { enabled } = sections.customer_data;
  const details = fieldDetailsOf(sections.customer_data);
  const company = await companyOf(deps.app, input.accountId, input.contact, enabled);
  const sources = { contact: input.contact, conversation: input.conversation, company };
  const facts = customerFacts(enabled, sources, details);

  const on = sections.attributes.items.filter(item => item.enabled);
  let attributes: Record<string, string> = {};
  let detection: PreparedTurn['detection'] = null;
  if (on.length > 0) {
    try {
      const result = await deps.brain.detect({
        history: input.history,
        attributes: on.map(({ key, name, description, values }) => ({ key, name, description, values })),
        spam_guidance: sections.guidance.items.filter(item => item.enabled && item.category === 'spam').map(item => item.text).slice(0, MAX_SPAM_GUIDANCE),
      });
      attributes = result.values;
      detection = { costUsd: Number(result.cost_usd ?? 0), error: null };
    } catch (error) {
      detection = { costUsd: 0, error: (error as Error).message };
    }
  }

  const turnFacts: TurnFacts = {
    // After a failed detection nothing is known about the attributes, so rules on them are skipped, never matched.
    ...(detection?.error ? {} : Object.fromEntries(on.map(item => [`attribute:${item.key}`, attributes[item.key] ?? null]))),
    ...customerValues(enabled, sources),
    channel: input.conversation.meta.channel ?? null,
  };
  const labels: Record<string, string> = {
    channel: 'Channel',
    ...Object.fromEntries(on.map(item => [`attribute:${item.key}`, item.name])),
    ...fieldLabels(details),
  };
  const { rule, skipped } = firstMatch(sections.escalation.rules, turnFacts, labels);
  const unread = detection?.error ? on.map(item => `attribute:${item.key}`) : [];
  const unchecked = rule ? [] : mightMatch(sections.escalation.rules, turnFacts, unread);
  return { train, facts, attributes, detection, rule, skipped, unchecked, teams };
}
