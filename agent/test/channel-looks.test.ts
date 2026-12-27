import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { saveChannelRules, type ChannelRules } from '../src/channel-rules.js';
import type { Db } from '../src/db.js';
import { handleTurn } from '../src/jobs/turn.js';
import { setInboxMode } from '../src/repo.js';
import { firstMatch } from '../src/train/escalation.js';
import { customerValues } from '../src/train/customer-data.js';
import type { EscalationRule } from '../src/train/types.js';
import { markResolved } from '../src/trust.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

// When Magpie answers on a channel, and what customers see there.

let db: Db;
let teamId: number;
const CONVERSATION = 55;
const INBOX = 3;
const HANDS_OFF = { handoff: { team: null, reason: 'asked for a person' }, reply: "I'll get a teammate." };
const question = (id = 3) => ({ id, content: 'Do you ship to Canada?', message_type: 0 as const, private: false, created_at: id });

type Chat = ReturnType<typeof chatApp>;
const turn = (chat: Chat, { brain } = answeringBrain(), retryCount = 0) =>
  handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain }, { id: 'j', data: { teamId, conversationId: CONVERSATION, inboxId: INBOX }, retryCount });
const rules = (changes: Partial<ChannelRules>) => saveChannelRules(db, teamId, INBOX, changes);

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { inboxId: INBOX }));
  await setInboxMode(db, teamId, INBOX, 'auto');
});
afterAll(async () => {
  await db?.end();
});

describe('hours', () => {
  it.each([
    ['anytime', false, true],
    ['business_hours', true, true],
    ['business_hours', false, false],
    ['after_hours', false, true],
    ['after_hours', true, false],
    ['after_hours', null, true],
  ] as const)('%s, with the channel open = %s: answers = %s', async (hours, isOpen, answers) => {
    await rules({ hours });
    const chat = chatApp({ messages: [question()], meta: { inbox_open: isOpen } });
    await turn(chat);
    expect(chat.replies()).toHaveLength(answers ? 1 : 0);
    expect(chat.status).toBe(answers ? 'pending' : 'open');
  });

  it('finishes a chat it started when the hours change, and checks again after a resolve', async () => {
    await rules({ hours: 'after_hours', max_replies: 5 });
    const chat = chatApp({ messages: [question()], meta: { inbox_open: false } });
    await turn(chat);
    chat.meta.inbox_open = true;
    chat.customer('And to Mexico?');
    await turn(chat);
    expect(chat.replies()).toHaveLength(2);

    await markResolved(db, teamId, CONVERSATION);
    chat.customer('And to Spain?');
    await turn(chat);
    expect(chat.replies()).toHaveLength(2);
    expect(chat.status).toBe('open');
  });

  it('do not stop a chat a teammate gave to Magpie', async () => {
    await rules({ hours: 'after_hours' });
    const chat = chatApp({ messages: [question()], meta: { inbox_open: true, assignee_type: 'AgentBot' } });
    await turn(chat);
    expect(chat.replies()).toHaveLength(1);
  });
});

describe("the team's hand-off message", () => {
  const MESSAGE = 'A teammate will pick this up shortly.';

  it("replaces Magpie's words", async () => {
    await rules({ handoff_message: MESSAGE });
    const chat = chatApp({ messages: [question()] });
    await turn(chat, answeringBrain(HANDS_OFF));
    expect(chat.replies()).toEqual([MESSAGE]);
  });

  it('is sent when Magpie had nothing it could send itself', async () => {
    await rules({ handoff_message: MESSAGE });
    const chat = chatApp({ messages: [question()] });
    await turn(chat, answeringBrain({ ...HANDS_OFF, check: { passed: false, unsupported: ['x'] } }));
    expect(chat.replies()).toEqual([MESSAGE]);
    expect((await db.query('select status from agent.drafts')).rows).toEqual([{ status: 'pending' }]);
  });

  it('is sent once for a photo, even when sending fails the first time', async () => {
    await rules({ handoff_message: MESSAGE });
    const chat = chatApp({ messages: [{ ...question(), content: null, attachments: [{ id: 1, file_type: 'image' }] }] });
    chat.failOnce = 'sendReply';
    await expect(turn(chat)).rejects.toThrow('sendReply failed');
    await turn(chat, undefined, 1);
    expect(chat.replies()).toEqual([MESSAGE]);
    expect(chat.notes()).toHaveLength(1);
  });

  it('stays out of Draft mode', async () => {
    await setInboxMode(db, teamId, INBOX, 'draft');
    await rules({ handoff_message: MESSAGE });
    const chat = chatApp({ messages: [question()] });
    await turn(chat, answeringBrain(HANDS_OFF));
    expect(chat.replies()).toEqual([]);
  });
});

describe('sources for the customer', () => {
  const sources = [
    { id: '1', title: 'Shipping', url: 'https://shop.test/shipping' },
    { id: '2', title: 'Shipping, part 2', url: 'https://shop.test/shipping' },
    { id: '3', title: 'Our notes', url: null },
  ];

  it('are off at first, and list public pages once when on', async () => {
    const off = chatApp({ messages: [question()] });
    await turn(off, answeringBrain({ sources }));
    expect(off.sources).toEqual([[]]);

    await db.query('truncate agent.conversations');
    await rules({ show_sources: true });
    const on = chatApp({ messages: [question()] });
    await turn(on, answeringBrain({ sources }));
    expect(on.sources).toEqual([[{ title: 'Shipping, part 2', url: 'https://shop.test/shipping' }]]);
  });

  it('stay out of email', async () => {
    await rules({ show_sources: true });
    const chat = chatApp({ messages: [question()], meta: { channel: 'Channel::Email' } });
    await turn(chat, answeringBrain({ sources }));
    expect(chat.sources).toEqual([[]]);
  });
});

describe('rules on contact labels', () => {
  const rule = (op: 'is' | 'is_not', value: string): EscalationRule => ({
    id: 'r1',
    name: 'VIPs',
    enabled: true,
    conditions: [{ field: 'customer:labels', op, value }],
    action: { kind: 'stay_silent' },
  });
  const matches = (labels: string[] | undefined, op: 'is' | 'is_not', value: string) =>
    firstMatch([rule(op, value)], customerValues(['labels'], { contact: { id: 9, labels }, conversation: chatApp({ messages: [] }) as never })).rule !== null;

  it('look at each label on its own', () => {
    expect(matches(['vip', 'b2b'], 'is', 'VIP')).toBe(true);
    expect(matches(['non-vip'], 'is', 'vip')).toBe(false);
    expect(matches(['vip', 'b2b'], 'is_not', 'vip')).toBe(false);
    expect(matches([], 'is_not', 'vip')).toBe(true);
    expect(matches(undefined, 'is', 'vip')).toBe(false);
  });
});
