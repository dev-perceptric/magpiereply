import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { insertAction } from './helpers.js';
import { saveChannelRules } from '../src/channel-rules.js';
import type { AppMessage } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { sweepQuietChats } from '../src/jobs/quiet-sweep.js';
import { handleTurn } from '../src/jobs/turn.js';
import { getConversationState, setInboxMode } from '../src/repo.js';
import { markResolved, setFlag, setMonthlyCap } from '../src/trust.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb, signedHeaders } from './helpers.js';

// No customer is left waiting: files without text, customers who come back, chats given to Magpie, and quiet chats.

let db: Db;
let teamId: number;
let hook: { hookId: string; secret: string };
const CONVERSATION = 55;
const INBOX = 3;
const PHOTO = [{ id: 1, file_type: 'image' }];
const HANDS_OFF = { handoff: { team: null, reason: 'asked for a person', kind: 'asked_for_person' }, reply: "I'll get a teammate." };
const customer = (id: number, content: string | null, attachments: AppMessage['attachments'] = []): AppMessage => ({
  id,
  content,
  message_type: 0,
  private: false,
  created_at: id,
  attachments,
});

type Chat = ReturnType<typeof chatApp>;
type Brain = ReturnType<typeof answeringBrain>;
const turn = (chat: Chat, { brain }: Brain, retryCount = 0) =>
  handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain }, { id: 'j', data: { teamId, conversationId: CONVERSATION, inboxId: INBOX }, retryCount });
const reasons = async () => (await db.query('select reason from agent.handoffs order by id')).rows.map(row => row.reason);
const row = async () => (await db.query('select * from agent.conversations')).rows[0];

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('delete from agent.flags');
  const team = await createTestTeam(db, { inboxId: INBOX });
  teamId = team.teamId;
  hook = team;
  await setInboxMode(db, teamId, INBOX, 'auto');
});
afterAll(async () => {
  await db?.end();
});

describe('a message without text', () => {
  it('goes to a person, who is told what it was', async () => {
    const chat = chatApp({ messages: [customer(3, null, PHOTO)] });
    const brain = answeringBrain();
    await turn(chat, brain);

    expect(brain.requests).toHaveLength(0);
    expect(chat.status).toBe('open');
    expect(chat.notes()).toEqual(["The customer sent a photo. Magpie can't read it yet, so a person needs to look."]);
    expect(chat.labels).toEqual(['needs-human']);
    expect(await reasons()).toEqual(['unreadable_file']);
  });

  it('is still handed over when opening the chat fails the first time', async () => {
    const chat = chatApp({ messages: [customer(3, null, PHOTO)] });
    chat.failOnce = 'openConversation';
    await expect(turn(chat, answeringBrain())).rejects.toThrow('openConversation failed');
    await turn(chat, answeringBrain(), 1);
    expect(chat.status).toBe('open');
    expect(chat.notes()).toHaveLength(1);
  });

  it('with text next to it: Magpie answers the text, knows about the file and tells the team', async () => {
    const chat = chatApp({ messages: [customer(3, 'Do you ship to Canada?', PHOTO)] });
    const brain = answeringBrain();
    await turn(chat, brain);

    expect(brain.requests[0]!.history).toEqual([{ role: 'customer', content: "Do you ship to Canada?\n[Attached: a photo. You can't open it.]" }]);
    expect(chat.replies()).toEqual(['Yes, we ship to Canada.']);
    expect(chat.notes()).toEqual(["The customer also sent a photo, which Magpie couldn't read."]);
    expect(chat.status).toBe('pending');
  });
});

describe('who has the conversation', () => {
  it('leaves it with people after a hand-off', async () => {
    const chat = chatApp({ messages: [customer(3, 'A person please')] });
    await turn(chat, answeringBrain(HANDS_OFF));
    chat.customer('Hello?');
    const later = answeringBrain();
    await turn(chat, later);
    expect(later.requests).toHaveLength(0);
    expect(await reasons()).toEqual(['asked_for_person']);
  });

  it('answers a customer who returns after the hand-off was resolved, and keeps it counted as handed off', async () => {
    const chat = chatApp({ messages: [customer(3, 'A person please')] });
    await turn(chat, answeringBrain(HANDS_OFF));
    chat.teammate('Sorted!');
    await markResolved(db, teamId, CONVERSATION);
    chat.status = 'pending';
    chat.customer('Do you ship to Canada?');
    await turn(chat, answeringBrain());

    expect(chat.replies().at(-1)).toBe('Yes, we ship to Canada.');
    expect(await row()).toMatchObject({ with_people: false, handed_off: true, open_replies: 1, auto_replies: 2 });
  });

  it('answers the waiting question when a teammate gives the chat to Magpie, whoever the channel answers', async () => {
    await saveChannelRules(db, teamId, INBOX, { audience: 'visitors' });
    const chat = chatApp({ messages: [customer(3, 'Do you ship to Canada?')] });
    await turn(chat, answeringBrain());
    expect(chat.status).toBe('open');
    expect(chat.replies()).toEqual([]);

    chat.status = 'pending';
    Object.assign(chat.meta, { assignee: { id: 7 }, assignee_type: 'AgentBot' });
    await turn(chat, answeringBrain());
    expect(chat.replies()).toEqual(['Yes, we ship to Canada.']);
  });

  it('never talks over a teammate who is on the chat', async () => {
    const chat = chatApp({ status: 'open', messages: [customer(3, 'Hi')] });
    chat.teammate('Hi, how can I help?');
    chat.customer('Do you ship to Canada?');
    const brain = answeringBrain();
    await turn(chat, brain);
    expect(brain.requests).toHaveLength(0);
  });

  it('does not answer a question a teammate already answered', async () => {
    const chat = chatApp({ messages: [customer(3, 'Do you ship to Canada?')] });
    chat.teammate('We do!');
    const brain = answeringBrain();
    await turn(chat, brain);
    expect(brain.requests).toHaveLength(0);
  });

  it('looks again when the app puts a chat back in Pending', async () => {
    await db.query('insert into agent.conversations (team_id, conversation_id, resolved_at, auto_replies) values ($1, $2, now(), 1)', [teamId, CONVERSATION]);
    const queued: unknown[] = [];
    const http = createHttpApp({ db, encryptionKey: ENCRYPTION_KEY, healthCheck: async () => undefined, enqueueTurn: async job => queued.push(job) > 0 });
    const body = JSON.stringify({ event: 'conversation_status_changed', id: CONVERSATION, status: 'pending', inbox_id: INBOX, account: { id: 1 } });
    const response = await http.request(`/hooks/magpie/${hook.hookId}`, { method: 'POST', headers: signedHeaders(hook.secret, body), body });

    expect(await response.json()).toEqual({ status: 'queued' });
    expect(queued).toEqual([{ teamId, conversationId: CONVERSATION, inboxId: INBOX }]);
    expect(await row()).toMatchObject({ resolved_at: null, reopened: 1 });
  });
});

describe('the reply limit', () => {
  it('is set per channel and starts again after a resolve', async () => {
    await saveChannelRules(db, teamId, INBOX, { max_replies: 3 });
    const chat = chatApp({ messages: [customer(1, 'One')] });
    await turn(chat, answeringBrain());
    for (const question of ['Two', 'Three', 'Four']) {
      chat.customer(question);
      await turn(chat, answeringBrain());
    }
    expect(chat.replies()).toHaveLength(3);
    expect(chat.notes()).toEqual(['Magpie answered 3 times and the customer is still writing. Over to you.']);
    expect(await reasons()).toEqual(['reply_limit']);

    await markResolved(db, teamId, CONVERSATION);
    chat.status = 'pending';
    chat.customer('Five');
    await turn(chat, answeringBrain());
    expect(chat.replies()).toHaveLength(4);
  });

  it('does not count the steps of a refund', async () => {
    const chat = chatApp({ messages: [customer(1, 'I was charged twice')] });
    await turn(chat, answeringBrain({ tools: [{ name: 'propose_refund', arguments: {} }] }));
    expect(await getConversationState(db, teamId, CONVERSATION)).toMatchObject({ autoReplies: 1, openReplies: 0 });
  });
});

describe('a customer who went quiet', () => {
  const asked: unknown[] = [];
  const decides = (solved: boolean, reason = 'Everything was answered.') =>
    answeringBrain({}, { quiet: async request => (asked.push(request), { solved, reason, cost_usd: '0.00025' }) });
  const sweep = (chat: Chat, { brain }: Brain) => sweepQuietChats({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain });
  const passTime = () => db.query("update agent.conversations set quiet_check_at = now() - interval '1 minute' where quiet_check_at is not null");

  async function answered() {
    await saveChannelRules(db, teamId, INBOX, { quiet_action: 'review', quiet_minutes: 60, quiet_message: 'Closing this for now. Write any time.' });
    const chat = chatApp({ messages: [customer(3, 'Do you ship to Canada?')] });
    await turn(chat, answeringBrain());
    asked.length = 0;
    return chat;
  }

  it('is left alone until the wait is over', async () => {
    const chat = await answered();
    await sweep(chat, decides(true));
    expect(asked).toHaveLength(0);
    const minutes = (await db.query('select extract(epoch from quiet_check_at - now()) / 60 as m from agent.conversations')).rows[0].m;
    expect(Math.round(Number(minutes))).toBe(60);
  });

  it('is closed with the closing message when the chat is solved', async () => {
    const chat = await answered();
    await passTime();
    await sweep(chat, decides(true));

    expect(asked).toEqual([{ history: [{ role: 'customer', content: 'Do you ship to Canada?' }, { role: 'agent', content: 'Yes, we ship to Canada.' }] }]);
    expect(chat.replies().at(-1)).toBe('Closing this for now. Write any time.');
    expect(chat.status).toBe('resolved');
    expect((await row()).quiet_check_at).toBeNull();
    expect((await db.query('select kind, cost_usd from agent.usage')).rows).toEqual([{ kind: 'quiet', cost_usd: '0.00025' }]);
  });

  it('goes to a person when it is not solved', async () => {
    const chat = await answered();
    await passTime();
    await sweep(chat, decides(false, 'The size question has no answer.'));
    expect(chat.status).toBe('open');
    expect(chat.notes().at(-1)).toBe("The customer went quiet and this doesn't look solved: The size question has no answer.");
    expect(await row()).toMatchObject({ with_people: true, handed_off: true });
    expect(await reasons()).toEqual(['went_quiet']);
  });

  it('goes to a person when the check fails or the monthly limit is reached', async () => {
    const chat = await answered();
    await passTime();
    await sweep(chat, answeringBrain());
    expect(chat.status).toBe('open');
    expect(chat.notes().at(-1)).toContain("Magpie couldn't check it.");

    await db.query('truncate agent.conversations');
    const capped = await answered();
    await setMonthlyCap(db, teamId, 0.001);
    await passTime();
    await sweep(capped, decides(true));
    expect(asked).toHaveLength(0);
    expect(capped.status).toBe('open');
  });

  it('is not closed when they write while Magpie is deciding', async () => {
    const chat = await answered();
    await passTime();
    await sweep(chat, answeringBrain({}, { quiet: async () => (chat.customer('One more thing'), { solved: true, reason: '', cost_usd: '0' }) }));
    expect(chat.status).toBe('pending');
    expect(chat.replies()).toHaveLength(1);
  });

  it('is left to people when a teammate joined, and while a refund waits', async () => {
    const chat = await answered();
    chat.teammate('Hi!');
    await passTime();
    await sweep(chat, decides(true));

    await db.query('truncate agent.conversations');
    const refund = await answered();
    await insertAction(db, teamId, CONVERSATION);
    await passTime();
    await sweep(refund, decides(true));
    expect(asked).toHaveLength(0);
    expect([chat.status, refund.status]).toEqual(['pending', 'pending']);
  });

  it('is checked once by two workers at the same time', async () => {
    const chat = await answered();
    await passTime();
    await Promise.all([sweep(chat, decides(true)), sweep(chat, decides(true))]);
    expect(asked).toHaveLength(1);
    expect(chat.replies()).toHaveLength(2);
  });

  it('gets the closing message once when closing fails the first time', async () => {
    const chat = await answered();
    await passTime();
    chat.failOnce = 'resolveConversation';
    await sweep(chat, decides(true));
    expect(chat.status).toBe('pending');
    await passTime();
    await sweep(chat, decides(true));
    expect(chat.status).toBe('resolved');
    expect(chat.replies().filter(reply => reply?.startsWith('Closing'))).toHaveLength(1);
  });

  it('is dropped when the channel stops the check, and kept while Magpie is paused', async () => {
    const chat = await answered();
    await passTime();
    await setFlag(db, 'all_paused', true);
    await sweep(chat, decides(true));
    expect((await row()).quiet_check_at).not.toBeNull();
    await setFlag(db, 'all_paused', false);
    await saveChannelRules(db, teamId, INBOX, { quiet_action: 'off' });
    await sweep(chat, decides(true));
    expect(asked).toHaveLength(0);
    expect((await row()).quiet_check_at).toBeNull();
  });
});
