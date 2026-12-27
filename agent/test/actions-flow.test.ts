import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { actionsIn } from '../src/actions/store.js';
import type { BrainClient, BrainTurnReply, BrainTurnRequest } from '../src/brain.js';
import type { AppClient, AppMessage } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { handleTurn } from '../src/jobs/turn.js';
import { latestDraft, setInboxMode } from '../src/repo.js';
import { connectStripe, fakeStripe } from './fake-stripe.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, NO_DRAFTING, QUIET_APP } from './helpers.js';

// A refund from the customer's first message on, with the turn job, the tool routes and Stripe all real but Stripe's
// data. Only the model is scripted: each step says which tool it calls and what it writes.

const T0 = Math.floor(Date.UTC(2026, 11, 20, 9, 0) / 1000);

let db: Db;
let teamId: number;
let stripe: ReturnType<typeof fakeStripe>;
let messages: AppMessage[];
let notes: string[];
let verified: boolean;
let jobs = 0;

const app = {
  getConversation: async () => ({
    id: 55,
    status: 'open',
    meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::WebWidget', hmac_verified: verified },
  }),
  listMessages: async () => messages,
  createPrivateNote: async (_account: number, _conversation: number, content: string) => void notes.push(content),
  sendReply: async (_account: number, _conversation: number, content: string) => void messages.push({ id: messages.length + 1, content, message_type: 1, private: false, created_at: 0 }),
  openConversation: async () => undefined,
  listTeams: async () => [{ id: 4, name: 'Billing' }],
  assignTeam: async () => undefined,
  ...QUIET_APP,
  setPriority: async () => undefined,
  listConversationLabels: async () => [],
  setConversationLabels: async () => undefined,
  setConversationAttributes: async () => undefined,
  getContact: async () => ({ id: 9 }),
} as unknown as AppClient;

const says = (content: string) => void messages.push({ id: messages.length + 1, content, message_type: 0, private: false, created_at: 0 });

interface Script {
  tool?: ['propose' | 'answer', Record<string, string>];
  reply: string;
}

async function turn(script: Script): Promise<BrainTurnRequest> {
  const http = createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    apps: { publicUrl: 'https://agent.example.com', env: {}, fetch: stripe.fetch, publicAppUrl: 'https://app.example.com' },
  });
  let sent: BrainTurnRequest | undefined;
  const brain = {
    ...NO_DRAFTING,
    detect: async () => ({ values: {}, cost_usd: '0' }),
    async runTurn(request: BrainTurnRequest): Promise<BrainTurnReply> {
      sent = request;
      let handoff = null;
      if (script.tool && request.actions) {
        const [path, body] = script.tool;
        const answer = await http.request(new URL(request.actions.url).pathname + `/${path}`, {
          method: 'POST',
          headers: { authorization: `Bearer ${request.actions.token}`, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        handoff = ((await answer.json()) as { handoff?: BrainTurnReply['handoff'] }).handoff ?? null;
      }
      return {
        reply: script.reply,
        sources: [],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        tools: [],
        proposals: [],
        handoff,
        seconds: 1,
        cost_usd: '0',
        tokens: {},
        matched: [],
        tool_results: [],
        usage: [],
        stopped: null,
        engine: 'magpie',
      };
    },
  } as unknown as BrainClient;
  jobs += 1;
  await handleTurn(
    { db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => app, brain, apps: { publicUrl: 'https://agent.example.com', env: {}, fetch: stripe.fetch } },
    { id: `job-${jobs}`, data: { teamId, conversationId: 55, inboxId: 3 } },
  );
  return sent!;
}

const lastReply = () => messages.filter(message => message.message_type === 1).at(-1)?.content;
const status = async () => (await actionsIn(db, teamId, 55))[0]?.status;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('update agent.flags set value = false');
  ({ teamId } = await createTestTeam(db));
  await db.query('update agent.teams set refunds_enabled = true, refund_team_id = 4 where id = $1', [teamId]);
  await setInboxMode(db, teamId, 3, 'auto');
  await connectStripe(db, teamId);
  stripe = fakeStripe({ payments: [{ id: 'pi_1', amount: 3400, created: T0 }, { id: 'pi_2', amount: 3400, created: T0 + 60 }] });
  messages = [];
  notes = [];
  verified = true;
});
afterAll(async () => db?.end());

describe('a refund in Auto mode', () => {
  it('asks with the amount, takes the yes, and waits for a teammate', async () => {
    says('I was charged twice');
    expect((await turn({ tool: ['propose', { charge_id: 'pi_2' }], reply: 'I see a duplicate. Shall I ask the team to refund it?' })).actions).toMatchObject({ can_answer: false });
    expect(lastReply()).toContain('Reply YES to go ahead with the $34.00 refund.');
    expect(await status()).toBe('awaiting_customer');

    says('yes please');
    expect((await turn({ tool: ['answer', { answer: 'yes' }], reply: 'A teammate will review it within one business day.' })).actions).toMatchObject({ can_answer: true });
    expect(await status()).toBe('awaiting_approval');
    expect(lastReply()).toBe('A teammate will review it within one business day.');
  });

  it('counts a question a teammate sent from an edited draft', async () => {
    await setInboxMode(db, teamId, 3, 'draft');
    says('I was charged twice');
    await turn({ tool: ['propose', { charge_id: 'pi_2' }], reply: 'Shall we refund it?' });
    expect((await latestDraft(db, teamId, 55))?.reply).toContain('$34.00');
    await app.sendReply(1, 55, 'Hi Maya! Do you want the extra $34 back?');
    says('yes');
    await turn({ tool: ['answer', { answer: 'yes' }], reply: 'Thanks!' });
    expect(await status()).toBe('awaiting_approval');
  });

  it("doesn't take a yes from someone who signed out", async () => {
    says('I was charged twice');
    await turn({ tool: ['propose', { charge_id: 'pi_2' }], reply: 'Refund $34.00?' });
    verified = false;
    says('yes');
    expect((await turn({ tool: ['answer', { answer: 'yes' }], reply: 'Please sign in first.' })).actions).toBeUndefined();
    expect(await status()).toBe('awaiting_customer');
  });

  it('hands over when Stripe says the charge is disputed', async () => {
    stripe.state.payments[1]!.disputed = true;
    says('I was charged twice');
    await turn({ tool: ['propose', { charge_id: 'pi_2' }], reply: 'A teammate handles this one.' });
    expect(notes.join('\n')).toContain('to Billing');
    expect(await status()).toBeUndefined();
  });

  it('works as before for a team without refunds on', async () => {
    await db.query('update agent.teams set refunds_enabled = false');
    says('I was charged twice');
    expect((await turn({ reply: 'Let me check.' })).actions).toBeUndefined();
  });
});
