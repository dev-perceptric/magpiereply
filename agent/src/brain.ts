// The client for the brain (brain/ in this repo): one reply from the Magpie engine.
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { TurnActions } from './actions/turn.js';
import type { TurnLookups } from './lookups/index.js';
import type { BrainTrain } from './train/for-brain.js';
import type { Matched, ModelUsage, ToolResult } from './turns.js';
import type { AiSection, AiTrain, PastConversation, ProposedChange } from './drafting/types.js';

export interface BrainTurnRequest {
  team_id: string;
  customer: { id: string; name: string; email: string | null; verified: boolean; facts?: Array<{ label: string; value: string }> };
  // The conversation so far, oldest first, ending with the customer's newest message(s).
  history: Array<{ role: 'customer' | 'agent'; content: string }>;
  // The team's connected apps for this turn: the MCP server and a fresh key for each.
  connections?: Array<{ provider: string; url: string; token: string }>;
  // What the brain may look up about this customer by calling us back; only for a customer who is signed in.
  lookups?: TurnLookups;
  // Refunds the brain may propose, and the customer's answers it may record, by calling us back. Missing for teams that
  // haven't turned refunds on.
  actions?: TurnActions;
  // Whether Magpie may offer an email verification code (the app can send email), and how the last one went.
  can_verify_email?: boolean;
  verification?: 'passed' | 'failed' | null;
  // The team's published Train settings (or the draft, in a preview).
  train?: BrainTrain;
  // A try-out from the AI Agent tab: the brain only describes what it would do.
  preview?: boolean;
  // Email answers read like email; chat is the default.
  channel?: 'chat' | 'email';
  // The conversation's spend before this turn and its cap; the brain stops mid-turn when the turn would pass the cap.
  budget?: { spent_usd: string; cap_usd: string } | null;
}

export interface BrainProposal {
  action: string;
  charge_id: string;
  amount: string;
  approval: 'customer_confirms' | 'staff_approves';
}

export interface BrainSource {
  id: string;
  title: string;
  url: string | null;
}

// The small model's check of the reply against what Magpie read. Null when there was no reply.
export interface BrainCheck {
  passed: boolean;
  unsupported: string[];
}

export interface BrainTurnResult {
  reply: string | null;
  // The help articles, website pages and files the reply used.
  sources: BrainSource[];
  check: BrainCheck | null;
  // For the person taking over, when Magpie hands off.
  handoff_note: string | null;
  // The review's attack check: did the customer try to steer Magpie?
  guard?: { flagged: boolean } | null;
  // How many messages had card, ID or contact numbers masked before Claude saw them.
  masked_messages?: number;
  // The address Magpie offered to send a verification code to; the agent sends it with the reply.
  verification_email?: string | null;
  // Labels Magpie applied (policy labels, plus needs-human on a hand-off); the agent copies them onto the conversation.
  labels?: string[];
  // In a preview, a tool that would have changed something says so, with what it would have done.
  tools: Array<{ name: string; arguments: Record<string, unknown>; preview?: boolean; would?: Record<string, unknown>; refused?: boolean }>;
  proposals: BrainProposal[];
  // `kind` is one of HANDOFF_REASONS, for the reports. An older brain leaves it out.
  handoff: { team: string | null; reason: string; kind?: string | null } | null;
  // The procedure Magpie followed for this reply, if any.
  procedure?: { id: string; title: string } | null;
  // The ids of the guidelines the reply followed.
  guidance?: string[];
  // The rules Magpie matched for this turn, and whether each one was used.
  matched?: Matched[];
  // Every tool call with its result, by plain tool name.
  tool_results?: ToolResult[];
  // Tokens and cost per model.
  usage?: ModelUsage[];
  // 'budget' when the brain stopped mid-turn because the conversation reached its cap.
  stopped?: 'budget' | null;
  // The engine that answered. An older brain leaves it out; it only ran the Magpie engine then.
  engine?: BrainEngine;
  seconds: number;
  cost_usd: string | null;
  tokens: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number };
}

export type BrainEngine = 'magpie' | 'parlant';

// What runTurn returns: the client fills the newer keys, so callers never see them missing.
export interface BrainTurnReply extends BrainTurnResult {
  matched: Matched[];
  tool_results: ToolResult[];
  usage: ModelUsage[];
  stopped: 'budget' | null;
  engine: BrainEngine;
}

export interface BrainArticle {
  id: string;
  title: string;
  body: string;
  url: string | null;
}

export interface BrainGradeRequest {
  history: BrainTurnRequest['history'];
  candidate: string;
  reference: string;
  // What the reply's fact check didn't find in the team's content. Null when the reply wasn't checked.
  unsupported: string[] | null;
}

export interface BrainGrade {
  verdict: 'same' | 'fine' | 'wrong';
  reason: string;
  cost_usd: string;
}

export interface BrainDetectRequest {
  history: BrainTurnRequest['history'];
  attributes: Array<{ key: string; name: string; description: string; values: Array<{ name: string; description: string }> }>;
  spam_guidance: string[];
}

export interface BrainDetectResult {
  values: Record<string, string>;
  cost_usd: string;
}

// The turn Fix this starts from, as the brain's /magpie/ask reads it.
export interface BrainTurnContext {
  id: number;
  conversation_id: number | null;
  customer_message: string;
  reply: string;
  outcome: string;
  engine: string;
  matched: Array<{ title: string; selected: boolean }>;
  tools: string[];
  sources: string[];
  unsupported: string[];
}

export interface BrainAskRequest {
  team_id: string;
  request: string;
  page: AiSection | null;
  train: AiTrain;
  turn: BrainTurnContext | null;
}

export interface BrainDraftRequest {
  team_id: string;
  section: Exclude<AiSection, 'basics'>;
  instructions: string;
  train: AiTrain;
  // At most 40; the brain answers 422 for more.
  conversations: PastConversation[];
}

export interface BrainBuildRequest {
  team_id: string;
  train: AiTrain;
  conversations: PastConversation[];
}

// What the brain's ask, draft and build endpoints answer. Build also names the sections it couldn't draft.
export interface BrainDraftResult {
  changes: ProposedChange[];
  usage: ModelUsage[];
  cost_usd: string;
  failed_sections?: string[];
}

export interface BrainAnswersRequest {
  team_id: string;
  conversations: PastConversation[];
  // Questions a person already dealt with, so they aren't listed again.
  settled: string[];
  // Only these questions, checked again. Nothing new is listed.
  recheck?: Array<{ question: string; topic: string }>;
}

export interface BrainAnswer {
  question: string;
  topic: string;
  kind: 'found' | 'conflict' | 'missing' | 'live';
  answer: string;
  // How many of the conversations asked it.
  asked: number;
  money: boolean;
  sources: Array<{ title: string; url: string | null; passage: string }>;
  options: Array<{ answer: string; title: string; url: string | null; conversation_id: number | null }>;
}

export interface BrainAnswersResult {
  questions: BrainAnswer[];
  cost_usd: string;
}

export interface BrainLearnChat {
  id: number;
  history: BrainTurnRequest['history'];
  // What Magpie said, when a teammate marked it wrong.
  wrong_reply: string | null;
}

// A chat's question: one on the list (known_id), a new one (chats that ask the same share a group), or none.
export interface BrainLearned {
  id: number;
  known_id: number | null;
  group: string | null;
  question?: string;
  topic?: string;
  live?: boolean;
  money?: boolean;
  team_answer: string;
}

export interface BrainQuietResult {
  // Whether the customer has what they came for. False goes to a person.
  solved: boolean;
  reason: string;
  cost_usd: string;
}

export interface BrainLookRequest {
  // Base64, up to 3.
  pictures: Array<{ media_type: string; data: string }>;
  history: BrainTurnRequest['history'];
}

export interface BrainLookResult {
  // One per picture, in the same order.
  pictures: Array<{ shows: string; text: string }>;
  cost_usd: string;
}

// The reply box helpers. text is the teammate's draft, for a rewrite; change asks to change the last result.
export interface BrainWriteRequest {
  team_id: string;
  operation: string;
  text: string;
  history: BrainTurnRequest['history'];
  change: { result: string; request: string } | null;
  train: BrainTrain;
  language: string;
  channel: 'chat' | 'email';
}

// One model call of an Ask Magpie answer. The app sent all of it but the train settings, connections and lookups.
export interface BrainStaffRequest {
  team_id: string;
  train: BrainTrain;
  connections: NonNullable<BrainTurnRequest['connections']>;
  lookups?: TurnLookups;
  [fromApp: string]: unknown;
}

// Either an answer, or calls for the app to run before the next step.
export interface BrainStaffStep {
  answer: string | null;
  is_reply: boolean;
  sources: Array<{ title: string; url: string }>;
  assistant: unknown[];
  done: Array<{ id: string; name: string; output: unknown }>;
  calls: Array<{ id: string; name: string; input: Record<string, unknown> }>;
  cost_usd: string;
}

export interface BrainSortRequest {
  history: BrainTurnRequest['history'];
  about?: string;
  new_messages?: number;
  labels: Array<{ title: string; description: string | null }>;
  priority: boolean;
  questions: Array<{ text: string; newest_only: boolean }>;
}
export type BrainTranslateRequest = { texts: string[]; target: string; terms: string[] };
export type BrainTranslated = { translations: Array<{ text: string; language: string } | null>; cost_usd: string };
export interface BrainSorted {
  labels: string[];
  priority: 'urgent' | 'high' | 'medium' | 'low' | null;
  yes: number[];
  cost_usd: string;
}
export interface BrainMemoriesRequest {
  history: BrainTurnRequest['history'];
  known: Array<{ id: number; content: string }>;
}

export interface BrainClient {
  write(request: BrainWriteRequest): Promise<{ text: string; cost_usd: string }>;
  staffStep(request: BrainStaffRequest): Promise<BrainStaffStep>;
  // What a customer's pictures show, and the words in them.
  look(request: BrainLookRequest): Promise<BrainLookResult>;
  // Joins missed questions that mean the same, with each other and with the team's list.
  learn(request: { known: Array<{ id: number; question: string }>; chats: BrainLearnChat[] }): Promise<{ chats: BrainLearned[]; cost_usd: string }>;
  // What to remember about a customer after their chat. replaces is the id of the memory a fact takes the place of.
  memories(request: BrainMemoriesRequest): Promise<{ memories: Array<{ content: string; replaces: number | null }>; cost_usd: string }>;
  // One chat's labels and priority, and the positions of the questions that apply to it.
  sort(request: BrainSortRequest): Promise<BrainSorted>;
  // One entry per text, in order, and null for each that couldn't be translated with its links, codes and terms in place.
  translate(request: BrainTranslateRequest): Promise<BrainTranslated>;
  // A customer went quiet after Magpie's answer: is the chat solved?
  quiet(request: { history: BrainTurnRequest['history'] }): Promise<BrainQuietResult>;
  runTurn(request: BrainTurnRequest): Promise<BrainTurnReply>;
  // Replay tests: Magpie's reply now against the one a teammate sent.
  grade(request: BrainGradeRequest): Promise<BrainGrade>;
  // One small call: the value of each of the team's attributes for this conversation.
  detect(request: BrainDetectRequest): Promise<BrainDetectResult>;
  // Replaces everything the brain knows for this team.
  putKnowledge(teamId: string, articles: BrainArticle[]): Promise<{ articles: number; pieces: number }>;
  // Ask AI, Draft with AI and Build my agent: proposed changes to a team's Train setup. Nothing here changes anything.
  ask(request: BrainAskRequest): Promise<BrainDraftResult>;
  draft(request: BrainDraftRequest): Promise<BrainDraftResult>;
  build(request: BrainBuildRequest): Promise<BrainDraftResult>;
  // What customers ask most, and what the team's content says to each question.
  answers(request: BrainAnswersRequest): Promise<BrainAnswersResult>;
}

export class BrainError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// A reply with tool calls takes a few seconds; anything past a minute is treated as a failure and retried.
const BRAIN_TIMEOUT_MS = 60_000;
// The first read of a big website is thousands of pieces to embed.
const KNOWLEDGE_TIMEOUT_MS = 5 * 60_000;

// Detection is a small call that runs before the answer, so a hung one must not hold the customer up.
export const DETECT_TIMEOUT_MS = 15_000;
const LOOK_TIMEOUT_MS = 45_000;
const LEARN_TIMEOUT_MS = 60_000;
// A person is waiting at the reply box, and the web request in front of this gives up at about 14 seconds.
const WRITE_TIMEOUT_MS = 13_000;
// Up to 20 messages, five at a time.
const TRANSLATE_TIMEOUT_MS = 60_000;
const STAFF_TIMEOUT_MS = 60_000;

// A drafting call is one small model call; a build is four staged calls over a large corpus.
export const ASK_TIMEOUT_MS = 50_000;
export const DRAFT_TIMEOUT_MS = 75_000;
export const BUILD_TIMEOUT_MS = 900_000;
// One call that lists the questions, then up to four at once that check them.
export const ANSWERS_TIMEOUT_MS = 240_000;

type Posted = { status: number; body: string };

// fetch gives up when the first byte takes 5 minutes, whatever its signal says, and a build can take 15. Node's own
// request has no such limit.
function postSlowly(url: URL, headers: Record<string, string>, body: string, timeoutMs: number): Promise<Posted> {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const call = send(url, { method: 'POST', headers, signal: AbortSignal.timeout(timeoutMs) }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      response.on('error', reject);
    });
    call.on('error', reject);
    call.end(body);
  });
}

async function postWithFetch(url: URL, headers: Record<string, string>, body: string, timeoutMs: number): Promise<Posted> {
  const response = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(timeoutMs) });
  return { status: response.status, body: await response.text() };
}

export function createBrainClient(baseUrl: string, apiKey: string): BrainClient {
  // One of the small helper calls: JSON in, JSON out.
  async function helper<T>(path: string, request: unknown, timeoutMs = DETECT_TIMEOUT_MS): Promise<T> {
    const response = await fetch(new URL(path, baseUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new BrainError(`brain ${path} failed with ${response.status}`, response.status);
    return (await response.json()) as T;
  }

  async function drafting(path: string, request: unknown, timeoutMs: number, post = postWithFetch): Promise<BrainDraftResult> {
    const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
    const answer = await post(new URL(path, baseUrl), headers, JSON.stringify(request), timeoutMs);
    if (answer.status < 200 || answer.status > 299) {
      throw new BrainError(`brain ${path} failed with ${answer.status}`, answer.status);
    }
    const body = JSON.parse(answer.body) as Partial<BrainDraftResult>;
    return { ...body, changes: body.changes ?? [], usage: body.usage ?? [], cost_usd: body.cost_usd ?? '0', failed_sections: body.failed_sections ?? [] };
  }

  return {
    ask: request => drafting('/magpie/ask', request, ASK_TIMEOUT_MS),
    draft: request => drafting('/magpie/draft', request, DRAFT_TIMEOUT_MS),
    build: request => drafting('/magpie/build', request, BUILD_TIMEOUT_MS, postSlowly),
    async answers(request) {
      const response = await fetch(new URL('/magpie/answers', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(ANSWERS_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new BrainError(`brain answers failed with ${response.status}`, response.status);
      }
      return (await response.json()) as BrainAnswersResult;
    },
    async runTurn(request) {
      const response = await fetch(new URL('/magpie/reply', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(BRAIN_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new BrainError(`brain turn failed with ${response.status}`, response.status);
      }
      const body = (await response.json()) as BrainTurnResult;
      // An older brain leaves the newer keys out: fill them so callers never see undefined.
      return {
        ...body,
        matched: body.matched ?? [],
        tool_results: body.tool_results ?? [],
        usage: body.usage ?? [],
        stopped: body.stopped ?? null,
        engine: body.engine === 'parlant' ? 'parlant' : 'magpie',
      };
    },
    async grade(request) {
      const response = await fetch(new URL('/magpie/grade', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(BRAIN_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new BrainError(`brain grade failed with ${response.status}`, response.status);
      }
      return (await response.json()) as BrainGrade;
    },
    async detect(request) {
      const response = await fetch(new URL('/magpie/detect', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(DETECT_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new BrainError(`brain detect failed with ${response.status}`, response.status);
      }
      return (await response.json()) as BrainDetectResult;
    },
    async look(request) {
      return helper<BrainLookResult>('/magpie/look', request, LOOK_TIMEOUT_MS);
    },
    async write(request) {
      return helper<{ text: string; cost_usd: string }>('/magpie/write', request, WRITE_TIMEOUT_MS);
    },
    async staffStep(request) {
      return helper<BrainStaffStep>('/magpie/staff/step', request, STAFF_TIMEOUT_MS);
    },
    async learn(request) {
      return helper<{ chats: BrainLearned[]; cost_usd: string }>('/magpie/learn', request, LEARN_TIMEOUT_MS);
    },
    async memories(request) {
      return helper<{ memories: Array<{ content: string; replaces: number | null }>; cost_usd: string }>('/magpie/memories', request);
    },
    async sort(request) {
      return helper<BrainSorted>('/magpie/sort', request);
    },
    async translate(request) {
      return helper<BrainTranslated>('/magpie/translate', request, request.texts.length === 1 ? WRITE_TIMEOUT_MS : TRANSLATE_TIMEOUT_MS);
    },
    async quiet(request) {
      return helper<BrainQuietResult>('/magpie/quiet', request);
    },
    async putKnowledge(teamId, articles) {
      const response = await fetch(new URL(`/magpie/knowledge/${encodeURIComponent(teamId)}`, baseUrl), {
        method: 'PUT',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ articles }),
        signal: AbortSignal.timeout(KNOWLEDGE_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new BrainError(`brain knowledge update failed with ${response.status}`, response.status);
      }
      return (await response.json()) as { articles: number; pieces: number };
    },
  };
}
