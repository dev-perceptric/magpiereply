import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { saveChannelRules } from '../src/channel-rules.js';
import type { AppMessage } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { handleTurn } from '../src/jobs/turn.js';
import { setInboxMode } from '../src/repo.js';
import { publishTrain } from '../src/train/releases.js';
import { saveSection } from '../src/train/sections.js';
import type { Condition, ConversationAttribute, RuleAction } from '../src/train/types.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

// A chat that should reach a person does, with the right team, and the customer hears about it.

let db: Db;
let teamId: number;
const INBOX = 3;
const TOPIC: ConversationAttribute = {
  key: 'topic',
  name: 'Topic',
  description: 'What it is about',
  purpose: 'routing',
  values: [
    { name: 'Legal', description: 'Lawyers' },
    { name: 'Other', description: 'The rest' },
  ],
  enabled: true,
};
const IS_LEGAL: Condition = { field: 'attribute:topic', op: 'is', value: 'Legal' };
const TO_LEGAL: RuleAction = { kind: 'hand_off', team_id: 9, priority: 'urgent' };
const FAILED_CHECK = { check: { passed: false, unsupported: ['a $5 fee'] } };
const customer = (id: number, content: string): AppMessage => ({ id, content, message_type: 0, private: false, created_at: id });

type Chat = ReturnType<typeof chatApp>;
type Brain = ReturnType<typeof answeringBrain>;
const turn = (chat: Chat, { brain }: Brain) =>
  handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain }, { id: 'j', data: { teamId, conversationId: 55, inboxId: INBOX } });
const reasons = async () => (await db.query('select reason from agent.handoffs order by id')).rows.map(row => row.reason);
const outcomes = async () => (await db.query('select outcome from agent.turns order by id')).rows.map(row => row.outcome);
const detects = (topic: string) => ({ detect: async () => ({ values: { topic }, cost_usd: '0' }) });
const failsToDetect = {
  detect: async () => {
    throw new Error('timeout');
  },
};

async function publishRule(conditions: Condition[], action: RuleAction = TO_LEGAL) {
  await saveSection(db, teamId, 'attributes', { items: [TOPIC] }, null);
  await saveSection(db, teamId, 'escalation', { rules: [{ id: 'r1', name: 'Legal', enabled: true, conditions, action }], guidance: [] }, null);
  await publishTrain(db, teamId, { note: '', by: null });
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db, { inboxId: INBOX })).teamId;
  await setInboxMode(db, teamId, INBOX, 'auto');
});
afterAll(async () => {
  await db?.end();
});

describe('a reply Magpie held back', () => {
  it('goes to people, tells the customer once and leaves the draft for a teammate', async () => {
    const chat = chatApp({ messages: [customer(1, 'What is the fee?')] });
    await turn(chat, answeringBrain(FAILED_CHECK));

    expect(chat.replies()).toEqual(['Thanks for your message. A teammate will take a look and reply here.']);
    expect(chat.status).toBe('open');
    expect(chat.notes()[0]).toContain('Yes, we ship to Canada.');
    expect(await reasons()).toEqual(['held_back']);
    expect(await outcomes()).toEqual(['held_back']);
    expect((await db.query('select status from agent.drafts')).rows).toEqual([{ status: 'pending' }]);
    expect((await db.query('select handed_off, with_people, quiet_check_at from agent.conversations')).rows).toEqual([
      { handed_off: true, with_people: true, quiet_check_at: null },
    ]);

    chat.customer('Hello?');
    const later = answeringBrain();
    await turn(chat, later);
    expect(later.requests).toHaveLength(0);
    expect(chat.replies()).toHaveLength(1);
  });

  it("uses the team's own hand-off message", async () => {
    await saveChannelRules(db, teamId, INBOX, { handoff_message: 'Our team will write back today.' });
    const chat = chatApp({ messages: [customer(1, 'What is the fee?')] });
    await turn(chat, answeringBrain(FAILED_CHECK));
    expect(chat.replies()).toEqual(['Our team will write back today.']);
  });

  it('tells the customer when Magpie handed off with words it could not send, and keeps the hand-off reason', async () => {
    const chat = chatApp({ messages: [customer(1, 'I want a person')] });
    await turn(chat, answeringBrain({ ...FAILED_CHECK, handoff: { team: null, reason: 'asked', kind: 'asked_for_person' } }));
    expect(chat.replies()).toEqual(['Thanks for your message. A teammate will take a look and reply here.']);
    expect(await reasons()).toEqual(['asked_for_person']);
  });
});

describe('escalation rules when detection fails', () => {
  it('a rule that might have matched sends the chat to a person', async () => {
    await publishRule([IS_LEGAL]);
    const chat = chatApp({ messages: [customer(1, 'My solicitor will write to you')] });
    const brain = answeringBrain({}, failsToDetect);
    await turn(chat, brain);

    expect(brain.requests).toHaveLength(0);
    expect(chat.status).toBe('open');
    expect(chat.notes()).toEqual(['Magpie couldn\'t check your escalation rules ("Legal"), so a person needs to look.']);
    expect(await reasons()).toEqual(['other']);
  });

  it('Magpie still answers when the rest of the rule rules it out', async () => {
    await publishRule([IS_LEGAL, { field: 'channel', op: 'is', value: 'Channel::Email' }]);
    const chat = chatApp({ messages: [customer(1, 'Hi')], meta: { channel: 'Channel::WebWidget' } });
    await turn(chat, answeringBrain({}, failsToDetect));
    expect(chat.replies()).toEqual(['Yes, we ship to Canada.']);
  });

  it('Magpie still answers when the rule also uses a field that is gone', async () => {
    await publishRule([IS_LEGAL, { field: 'customer:custom:gone', op: 'is', value: 'x' }]);
    const chat = chatApp({ messages: [customer(1, 'Hi')] });
    await turn(chat, answeringBrain({}, failsToDetect));
    expect(chat.replies()).toEqual(['Yes, we ship to Canada.']);
  });
});

describe('escalation rules at the reply limit', () => {
  async function chatAtTheLimit(): Promise<Chat> {
    const chat = chatApp({ messages: [customer(1, 'One')] });
    await turn(chat, answeringBrain({}, detects('Other')));
    chat.customer('Two');
    await turn(chat, answeringBrain({}, detects('Other')));
    chat.customer('I am suing you');
    return chat;
  }

  it("the rule's hand-off wins over the plain one", async () => {
    await publishRule([IS_LEGAL]);
    const chat = await chatAtTheLimit();
    const brain = answeringBrain({}, detects('Legal'));
    await turn(chat, brain);
    expect(brain.requests).toHaveLength(0);
    expect(await reasons()).toEqual(['team_rule']);
  });

  it('a stay-silent rule keeps the hand-off message back', async () => {
    await publishRule([IS_LEGAL], { kind: 'stay_silent' });
    await saveChannelRules(db, teamId, INBOX, { handoff_message: 'Our team will write back today.' });
    const chat = await chatAtTheLimit();
    await turn(chat, answeringBrain({}, detects('Legal')));
    expect(chat.replies()).toHaveLength(2);
  });
});
