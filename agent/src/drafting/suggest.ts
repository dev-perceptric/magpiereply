import { z } from 'zod';
import type { Db } from '../db.js';
import { createSet, finishSet, saveProposals } from './store.js';
import { AI_SECTIONS, CHANGE_OPS, type ChangeSource } from './types.js';

// Changes from a team's own AI app, sent by the app over MCP or pasted in by a person. Both end up on the review page.

const MAX_NOTE = 300;
const MAX_REASON = 1000;
export const MAX_PROPOSALS = 50;

// Apps guess at fields they aren't told about, and a wrong guess is dropped. test/drafting-suggest.test.ts tries an
// example of each.
const FIELDS = `basics: name, tone (warm, neutral or formal), length (short, standard or long).
agent: persona (500 characters at most), company_summary (1000).
guidance: title (80), text (1000), category (communication_style, clarification, content_sources, spam or other), when (300, empty for every chat), weight (low, medium or high).
observations: title (80), condition (300).
saved_replies: text (1000).
glossary: term (60), meaning (300), synonyms (a list of 10 at most).
escalation: text (500), a situation to pass to a person.
procedures: title (80), when (300), steps (a list of { id, kind, text }, where kind is instruction, condition, hand_off or end; a condition also takes then and otherwise, each a list of steps).
tests: question (500) and expected (1000), both needed.`;

const ProposalInput = z.object({
  section: z.enum(AI_SECTIONS).describe('The part of the setup this changes. Read get_train for what each one holds.'),
  op: z.enum(CHANGE_OPS).describe('basics and agent only take update. tests only takes add.'),
  item_id: z.string().nullable().default(null).describe('The id of the item to update or remove, from get_train. Leave it out for adds, basics and agent.'),
  value: z
    .unknown()
    .optional()
    .describe(`For add, the new item without an id. For update, only the fields that change. The fields of each section:\n${FIELDS}`),
  reason: z.string().max(MAX_REASON).default('').describe('One sentence on why, shown to the person who reviews it.'),
  conflicts_with: z.array(z.string()).max(MAX_PROPOSALS).default([]).describe('Ids of existing items this may clash with.'),
});

export const Suggestions = z.object({
  note: z.string().trim().min(1).max(MAX_NOTE).describe('What these changes are for, in a sentence.'),
  changes: z.array(ProposalInput).min(1).max(MAX_PROPOSALS),
});

export type Suggested = { setId: number; saved: number; dropped: number };

// Saves the changes that fit the rules as one set to review. Answers 'full' when too many already wait.
export async function suggest(db: Db, teamId: number, { note, changes }: z.output<typeof Suggestions>, by: string | null): Promise<Suggested | 'full'> {
  const setId = await createSet(db, teamId, { origin: 'mcp', request: note, by });
  if (typeof setId === 'string') return 'full';
  const source: ChangeSource = { kind: 'request', title: note, url: null, conversation_id: null, turn_id: null };
  try {
    const proposals = changes.map(change => ({ ...change, value: change.value ?? null, sources: [source] }));
    const { saved, dropped } = await saveProposals(db, teamId, setId, 'mcp', proposals);
    await finishSet(db, setId, { status: 'ready', dropped });
    return { setId, saved, dropped };
  } catch (error) {
    await finishSet(db, setId, { status: 'failed', error: "These changes couldn't be saved." });
    throw error;
  }
}
