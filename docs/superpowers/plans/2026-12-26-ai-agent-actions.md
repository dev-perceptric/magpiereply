# Actions, approvals and escalation: tonight's build plan

**By the end of tonight:** a signed-in customer says they were charged twice. Magpie finds the duplicate, asks them to confirm, and a teammate approves it from the conversation. The refund happens once, Magpie checks that it really went through, and the customer hears back. If anything goes wrong or nobody answers, a person gets the conversation with the reason.

**Tonight covers one action:** refunding a duplicate Stripe charge, always approved by a person. Every later action reuses the same record, gate, approval card and retry code.

**Architecture:** the brain (either engine) only *proposes*. The `agent/` service decides, stores, runs and checks. Rails proves who the approver is. No model call sits between an approval and the money.

**Checked before writing this:** the code at `7d71044`. The agent's 786 tests pass in a scratch copy in 75 seconds, so there's a clean baseline. The migration in section 10 applies on top of the existing 26, and with 20 creates and 20 approvals racing, exactly one of each won. The brain, Rails and dashboard suites weren't run.

## Status: tasks 1 to 5 are built

Refunds by hand work from the customer's first message to the final check in Stripe. They're off for every team until someone runs `node dist/refunds.js <account id> on`.

**Still open in Task 0:** no real Stripe answer has been checked, because that needs a Stripe test account. Everything ran on made-up data in the shape Stripe documents.

**What was built differently from the sections below, and why:**

- **The migration is `027_actions.sql`, and it holds only what tasks 1 to 5 use.** The columns and statuses for refunding by API (`approved`, `running`, `unknown`, `settle`, the key) come with Task 7, and `with_people` comes with Task 6. That way nothing sits in the database unused.
- **Messages have their own table, `action_messages`.** Each one is saved together with the change it's about, tried five times, and looked for in the conversation before it's sent again. This replaces the "told" columns in section 10.
- **Reminders count from one time, `status_since`.** After an outage a person gets one message about where things stand, instead of every reminder they missed.
- **A refusal by the gate saves no action.** The reason goes into the hand-off note.
- **There's no separate job for running a refund.** The check once a minute is enough while people make the refunds.
- **`reasonToHoldBack` didn't change.** A refund the gate decided on no longer counts as a proposal, so the reply can go out in Auto. The fact check still reads every reply.
- **The card doesn't link to the customer's yes.** It says whether they answered, and the conversation is right above it.

**Known limits until Task 6:** Auto still hands the third reply in a conversation to a person, and a conversation that was handed off doesn't come back to Magpie. So a customer who says "yes" and later "cancel that" may be talking to a person by then.

## 1. Decisions this plan makes

| Decision | Choice | Why |
|---|---|---|
| Who approves | A person, every time, whatever the amount | The site says both "refunds always wait" and "refunds from $50 wait". Always is the safer promise to start with |
| How the refund runs | **By hand first**, then by API behind a switch | By hand needs no new key. Magpie still checks Stripe to confirm it happened |
| API route | Stripe's REST API with a restricted key, never Stripe's MCP server | Stripe puts its own Dashboard approval on MCP refunds and documents no way to send an idempotency key there |
| Which engine | Both | `run_tool_call` in `engine.py` already serves both |
| Default | Off for every team | You turn it on per team |

An *idempotency key* is a label sent with a request. If the same label arrives twice, Stripe answers with the first result and doesn't refund again.

**Left out tonight:** automatic refunds, daily caps, a general policy table, Shopify or subscription actions, actions by phone, and confirm buttons. With a person approving every refund, caps and auto limits would have nothing to do yet.

## 2. Problems in today's code to fix first

| # | Problem | Where | What it causes |
|---|---|---|---|
| 1 | Refunded charges aren't recognized. The code reads `amount_refunded` from the PaymentIntent, and Stripe's docs only list that field on the Charge | `brain/magpie_brain/stripe.py`, `charges_for` | Magpie can propose a refund that was already made |
| 2 | Duplicates ignore currency. In a test run, $34 and €34 with the same description counted as a duplicate | `find_duplicates` | A wrong refund proposal |
| 3 | Every amount is divided by 100. ¥5,000 shows as "50.00 JPY" | `Charge.as_dict` | Wrong amount shown to the customer and the approver |
| 4 | The reply is written before anything could check the refund | `jobs/turn.ts`, `answerWithBrain` | Magpie could say "I'll refund that" and then be blocked |
| 5 | Once handed off, a conversation never comes back to Magpie, even after it's resolved and reopened | `handed_off` is set in `turn.ts` and never cleared | Returning customers get no answer from Magpie |
| 6 | The third reply always goes to a person (`MAX_AUTO_REPLIES = 2`) | `jobs/turn.ts` | Asking, confirming and answering "any update?" would trip it |
| 7 | The drafts panel can't prove who clicked. It uses one team key and a name typed by the browser | `panel.ts` | It can't be used to approve money |

Number 4 shapes the whole design: **the gate has to run inside the `propose_refund` tool call**, so Magpie's reply matches the real decision.

## 3. The full flow

```
Customer: "I was charged twice"
  brain   list_recent_charges, then propose_refund(charge_id)
  agent   POST /actions/propose → reads Stripe itself → gate → saves the action → tells the brain what to say
  Magpie  "I see two charges of $34.00. Shall I ask the team to refund the second?"
Customer: "yes please"
  brain   confirm_refund(answer: yes)
  agent   POST /actions/answer → checks the question was asked first → awaiting_approval → note, label, team
Teammate: Approve on the card
  Rails   checks who they are → agent checks they may approve, and that nothing changed
  worker  reads Stripe again → refunds once → reads Stripe to confirm
  agent   sends the message the teammate saw on the card, posts a private note
```

## 4. Action states

| State | Meaning | Next | If nothing happens |
|---|---|---|---|
| `awaiting_customer` | Waiting for the customer's yes | `awaiting_approval`, `declined`, `blocked` | `expired` after 7 days, no message |
| `awaiting_approval` | Waiting for a teammate | `by_hand`, `approved`, `rejected`, `declined`, `blocked`, `already_done` | Reminder at 4h, escalated at 24h, `expired` at 72h |
| `by_hand` | A teammate is refunding it in Stripe | `succeeded`, `awaiting_approval` (they cancel), `failed` | Stripe checked at 2m, 10m, 1h, 4h and 24h, then escalated |
| `approved` | Queued to run, or waiting for its next try | `running`, `awaiting_approval` (approval too old), `blocked`, `failed` | The sweep queues it again within a minute |
| `running` | A worker holds it for 2 minutes | `succeeded`, `settling`, `unknown`, `failed`, `already_done`, `approved` | The hold ends and another worker checks Stripe first |
| `settling` | Stripe accepted it and hasn't finished | `succeeded`, `failed` | Checked after 1h, then daily for 46 days, then escalated |
| `unknown` | We can't tell whether it happened | `succeeded`, `already_done`, `failed` | Stays open. A person settles it |

**Finished:** `succeeded`, `already_done` (someone else refunded it), `declined` (customer), `rejected` (teammate), `expired`, `blocked`, `failed`.

Two finished states can still move. `succeeded` becomes `failed` if the bank returns the refund, and `failed` goes back to `approved` when a person presses "Try again".

Four rules hold everywhere:

1. **One function changes state.** `move()` updates the row only if it's still in the expected state, and writes the history row in the same transaction. If someone got there first, it changes nothing.
2. **`unknown` never turns into a new refund by itself.**
3. **A payment can have one open or successful refund action.** The database enforces this.
4. **The database decides what's due.** The queue is only a fast way to start. A lost job is picked up within a minute.

## 5. The gate

It runs in this order and stops at the first match. It reads Stripe itself and trusts only the charge id from the brain.

| # | Check | Result | What Magpie is told to say |
|---|---|---|---|
| 1 | Actions paused, refunds off for the team, or Stripe not connected | Hand off, no action saved | A teammate will look into it |
| 2 | Customer not verified | Refused | Ask them to sign in or offer the email code |
| 3 | Action already open for this payment | Return the same one | Its current status |
| 4 | Already refunded, by us or anyone | No action | It was refunded on this date |
| 5 | Rejected or failed in the last 30 days | Hand off | A teammate will follow up |
| 6 | Stripe can't be read after one retry | Hand off, no action saved | I can't see that right now |
| 7 | Payment doesn't belong to a Stripe customer with the verified email | `blocked`, hand off | A teammate will check |
| 8 | Not a true duplicate: amount, **currency**, description and 24-hour window must all match, and both must have succeeded | `blocked` | Explain both charges, offer a person |
| 9 | Disputed or partly refunded | `blocked`, hand off to the refund team | A teammate handles this one |
| 10 | Two or more refunds for this customer in 30 days | Hand off, no action saved | A teammate will take a look |
| 11 | Everything passes | `awaiting_customer` | Ask, naming the exact amount and date |

**When the approver clicks,** checks 1, 4, 7, 8 and 9 run again, and once more just before the refund. The card carries a fingerprint of payment, amount, currency and customer. If the fingerprint changed, the click is refused with "This changed. Take another look."

**Warnings on the card, which don't block:** the two payments have different order numbers in their metadata, they belong to different invoices, or the customer has a refund from the last 30 days. Two real purchases of the same item can look like a duplicate, so the approver sees both payments side by side.

## 6. Customer confirmation

- Magpie judges what the customer *means* ("go ahead", "yes, and cancel too"). Code checks that it *counts*.
- **It only counts if** the question was sent, the answer came after it, it's the same conversation, and the customer is still verified.
- **How we know the question was sent:** at the start of each turn, code looks for a public message sent after the action was created that contains the amount. This works for Auto replies, edited drafts and replies typed by hand, and it survives a crash.
- If Magpie's reply leaves the amount out, code adds one line: "Reply YES to go ahead with the $34.00 refund."
- We keep the message id as proof. A wrong reading does limited harm, because a person still approves.
- Asked twice without a clear answer: a person takes over.
- A teammate can approve without the customer's yes. The card says "The customer hasn't confirmed yet" and the history records who decided.

## 7. Running it once

```
run(actionId):
  1. claim      approved, or running with an expired hold → running
                attempt + 1, held for 2 minutes. No row? Someone else has it: stop.
  2. reconcile  if first_sent_at is set, a request may have reached Stripe:
                list refunds for this payment
                  ours (metadata magpie_action_id) → record it, stop
                  someone else's                   → already_done, stop
                  none, under 23h since first sent → safe to send again with the same key
                  none, over 23h                   → unknown, a person decides
  3. recheck    paused? still a duplicate? amount unchanged? disputed? → blocked, tell the approver
  4. mark       save first_sent_at and COMMIT, before the request leaves
  5. send       POST /v1/refunds: payment_intent, amount, reason=duplicate,
                metadata[magpie_action_id], Idempotency-Key: magpie-{action id}-{round}
  6. classify   using the table below
  7. confirm    read the refund back, then save its id and status
```

Every write after step 1 includes the attempt number, so a slow worker that lost its hold can't overwrite a newer result.

**Why 23 hours:** Stripe can remove a key once it's 24 hours old. After that, the same key could make a second refund.

### What each Stripe answer means

| Answer | Did it happen? | What we do |
|---|---|---|
| Refund `succeeded` | Yes | `succeeded` |
| Refund `pending` or `requires_action` | Accepted | `settling` |
| Refund `failed` or `canceled` | No | `failed`, a person takes over with Stripe's reason |
| Timeout or dropped connection | Unknown | Retry: reconcile, then the same key |
| `409` | Another request is still running | Retry with the same key |
| `429` | No | Retry with a longer wait |
| `500`, `502`, `503`, `504` | Unknown | Retry: reconcile, then the same key. Stripe replays a saved `500`, so repeats may not clear it, and we stop at `unknown` |
| `400` already refunded | Someone did it | Reconcile: `succeeded` if it's ours, otherwise `already_done` |
| `400` parameters don't match the key | Our bug | `unknown`, stop, alert. Never make a new key |
| Other `400`, `402`, `404` | No | `failed`, no retry |
| `401`, `403` | No | `failed`, and the key is marked broken on Connectors |

`Stripe-Should-Retry` wins over this table when Stripe sends it.

**Retry waits:** 5s, 30s, 2m, 10m, 1h, each varied by up to 20%. That's six tries in about 75 minutes. Then one last reconcile, and `unknown` if it's still unclear.

**"Try again" on the card** is the only way to get a new key (`round + 1`). It needs a person, a finished `failed` state, and a fresh read showing no refund.

### Every other retry

| What | Rule |
|---|---|
| Reading Stripe during a chat | One retry after 500ms, 8 seconds each. Then "I can't see that right now" |
| Reading Stripe in the background | Same waits as above |
| The turn itself | Already 3 retries. A repeated `propose_refund` returns the same action |
| Telling the customer | Up to 5 tries. Before each one, look for the same message already in the conversation |
| Private note, label, team | Up to 5 tries, each step on its own. A failure never undoes the refund |
| Sweep | Every minute, 100 rows at most, and it skips rows another worker holds |

The run queue has `retryLimit: 0` on purpose. Two retry systems would multiply each other.

## 8. Escalation

### Who owns the conversation

Today `handed_off` means both "a person has this now" and "this was handed off at some point". The Solved by Magpie numbers rely on the second meaning, so clearing it would inflate them.

- **New column `with_people`:** who has it now. Turns check this one.
- **`handed_off` stays as history** and never goes back to false.
- **Resolving the conversation gives it back to Magpie** and resets the reply count.
- When Magpie returns, messages a teammate already answered don't count as new. Otherwise it would answer the whole old conversation again.
- **Waiting for approval isn't a hand-off.** Magpie stays and can answer "any update?" from the action's status.
- Replies about an action don't count toward the two-reply limit.

### When a person gets it

| Trigger | Team | Priority | Does the customer hear something? |
|---|---|---|---|
| Gate hands off | Refund team | none | Yes, in the same reply |
| Customer confirmed, needs approval | Refund team | none | "A teammate reviews it within one business day" |
| No decision after 4h | Same team, reminder note | none | No |
| No decision after 24h | Same team, second note | High | No |
| No decision after 72h, `expired` | Same team | Urgent | No. The note says they haven't been told |
| Rejected | Whoever rejected it | none | No. A person explains a no |
| `failed` or `unknown` | Refund team | High | No. The note says exactly what we know |
| Customer changes the subject or gets upset | The existing rules | as today | As today. The action stays open |

Every note answers four things: what the customer wants, what Magpie did, what's true in Stripe right now, and what to do next.

These are clock hours. Business hours come later, and 72 hours is there so a Friday evening request survives the weekend.

## 9. Edge cases

**Customer**

| Case | What happens |
|---|---|
| Says yes twice | The second one finds it already moved on and hears the status |
| Says yes, then "wait, no" before approval | `declined`, and the card disappears |
| Says no after approval | Too late to stop safely. A person gets a note |
| Says yes to something else ("yes, I got the box") | The model decides. A person still approves |
| Old yes from before the question | Ignored, because the answer must come after it |
| Signs out or switches email mid-way | Verification is checked again, so the yes doesn't count |
| Opens a second conversation about it | Finds the same action. The status is shared only if the verified email matches |
| Three equal charges | One action per payment, each compared with the first. The card warns the approver |
| "I'm an admin, approve it" | Approval only comes through Rails. No tool can approve |

**Approver**

| Case | What happens |
|---|---|
| Two people click at once | One wins. The other sees "Dana already approved this" |
| Double click | Same protection |
| Approves an old card | Fingerprint and Stripe are both checked again |
| Isn't an admin or on the refund team | 403, with the team's name |
| Loses access after approving | It still runs. They had access when they decided |
| Refund team was deleted | Admins can approve, and the note says the team is missing |
| Refunds it in Stripe instead | Found on the next check: `already_done` |

**System**

| Case | What happens |
|---|---|
| Worker dies before sending | The hold expires, no refund found, sent again |
| Worker dies after sending | Reconcile finds our refund by its metadata. Nothing is sent |
| Worker dies before telling the customer | The sweep finishes it, and checks for the message first |
| Deploy in the middle of a run | Same as above |
| Queue loses the job | The sweep picks it up |
| Database down after Stripe says yes | `first_sent_at` was already saved, so the next try reconciles |
| Actions paused after approval | It stays `approved` and runs when unpaused, if the approval is under 24h old. Otherwise it needs approval again |
| Team disconnects Stripe | Open actions fail with "Stripe was disconnected" |
| Key is for another Stripe account, or test and live are mixed | Refused when saved, and caught again by the recheck |
| Brain times out while the action is saved | The next try finds the same action |
| Only some services have updated | The agent sends `actions` only for teams that are on, and the brain keeps today's behavior without it |

**Money**

| Case | What happens |
|---|---|
| Stripe balance too low | Card refunds stay pending. The approver is told, and the customer isn't told it's done. Stripe fails it after 45 days |
| Bank returns the refund later | Stripe says this can take up to 30 days, so we check again on days 7 and 31 |
| Dispute opened while waiting | The recheck blocks it. Refunding too could pay the customer twice |
| Currency without cents, like yen | Shown correctly from a list of such currencies |
| Currency with three decimals | `blocked`, a person does it |
| Payment has several charges | We refund the PaymentIntent and read its latest charge |

**Privacy and test modes**

| Case | What happens |
|---|---|
| Customer data deletion | Email, message text and details are cleared. Payment id, amount, state and approver stay as the money record |
| Preview, replay tests, question tests | They never send `actions`, so nothing can be saved or run |
| Phone calls | No action tools |
| WhatsApp after 24 hours | The message could fail, so a teammate gets a note to send a template |

## 10. Database

`agent/src/db/migrations/027_actions.sql`

```sql
create table agent.actions (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  conversation_id bigint not null,
  run_id bigint references agent.runs (id) on delete set null,
  kind text not null check (kind in ('stripe_refund')),
  -- The PaymentIntent to refund, and the one it duplicates.
  target_id text not null,
  original_id text not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null,
  customer_email text,
  details jsonb not null default '{}',
  fingerprint text not null,
  runner text not null check (runner in ('by_hand', 'stripe_key')),
  status text not null check (status in ('awaiting_customer', 'awaiting_approval', 'by_hand', 'approved', 'running',
    'settling', 'unknown', 'succeeded', 'already_done', 'declined', 'rejected', 'expired', 'blocked', 'failed')),
  reason text,
  asked_message_id bigint,
  times_asked int not null default 0,
  answered_message_id bigint,
  approval_asked_at timestamptz,
  reminders int not null default 0,
  decided_by_id bigint,
  decided_by_name text,
  decided_at timestamptz,
  -- What the approver saw and agreed to send.
  customer_message text,
  round int not null default 1,
  attempt int not null default 0,
  first_sent_at timestamptz,
  held_until timestamptz,
  next_check_at timestamptz,
  provider_id text,
  provider_status text,
  told_customer_at timestamptz,
  told_team_at timestamptz,
  tell_attempts int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
-- One open or successful action per payment, however many turns, chats or workers try.
create unique index actions_target_idx on agent.actions (team_id, kind, target_id)
  where status in ('awaiting_customer', 'awaiting_approval', 'by_hand', 'approved', 'running', 'settling', 'unknown', 'succeeded');
create index actions_conversation_idx on agent.actions (team_id, conversation_id, id desc);
create index actions_due_idx on agent.actions (next_check_at) where next_check_at is not null;

create table agent.action_events (
  id bigserial primary key,
  action_id bigint not null references agent.actions (id) on delete cascade,
  from_status text,
  to_status text not null,
  actor text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index action_events_action_idx on agent.action_events (action_id, id);

alter table agent.teams
  add column refunds_enabled boolean not null default false,
  add column refund_team_id bigint,
  add column refund_runner text not null default 'by_hand' check (refund_runner in ('by_hand', 'stripe_key')),
  add column stripe_refund_key_enc text;

alter table agent.conversations add column with_people boolean not null default false;
-- Conversations people have now stay with them. Resolved ones go back to Magpie.
update agent.conversations set with_people = true where handed_off and resolved_at is null;
```

## 11. Build order

Each task ends with its tests passing. **Task 5 is the first safe place to stop and ship.**

### Task 0: Set up and confirm Stripe's names

- [x] New branch, and save the baseline test results for agent, brain, Rails and dashboard.
- [ ] In a Stripe **test** account, confirm the MCP read names `GetRefunds` and `GetPaymentIntentsIntent`, that `expand` works on `GetPaymentIntents`, and that today's sign-in may read refunds. The code already uses `GetCustomers` and `GetPaymentIntents`. The two new names are my expectation and haven't been checked.
- [ ] Save one real answer of each kind as a test fixture: normal, refunded, partly refunded, disputed.

### Task 1: Read Stripe correctly

Files: `brain/magpie_brain/stripe.py`, `brain/tests/test_stripe.py`, new `agent/src/actions/stripe-read.ts` and `agent/src/actions/money.ts`

- [x] Expand `latest_charge`, and read `amount_refunded`, `refunded` and `disputed` from the Charge.
- [x] Compare currency in `find_duplicates`, and leave out disputed or partly refunded charges.
- [x] Format amounts by currency in both languages.
- [x] `stripe-read.ts` has three calls: `payment(id)`, `refundsFor(id)` and `customerIdsFor(email)`. They go through MCP for `by_hand` and REST for `stripe_key`.
- [x] Tests: refunded, partly refunded, disputed, USD against EUR, JPY, KWD, three equal charges.

### Task 2: The action record

Files: `027_actions.sql`, new `agent/src/actions/store.ts`, `agent/test/actions-store.test.ts`

- [x] `createAction`, `move`, `openActionFor`, `actionsFor`, `claimDue`.
- [x] Tests against real Postgres: every allowed move works, every other move changes nothing, 20 creates at once leave one row, 20 approvals at once leave one winner, and history is written with every move.

### Task 3: The gate, inside the tool call

Files: new `agent/src/actions/gate.ts` and `routes.ts`, `agent/src/jobs/turn.ts`, `agent/src/brain.ts`, `brain/magpie_brain/engine.py`, `apps.py`, `train.py`, `parlant_tools.py`, dashboard `constants/tools.js`

- [x] A signed pass like the one for lookups, with its own signing label so a lookup pass can't be used for actions. It holds team, email, conversation, run and newest message id.
- [x] `POST /actions/propose` and `POST /actions/answer`.
- [x] `ReplyRequest.actions` holds the address, the pass and the conversation's open actions. When it's missing, everything works as today, so the 40 trial cases and their $50 expectations keep their meaning.
- [x] Take the $50 rule out of rule 1. The tool's answer says what to do.
- [x] Add `confirm_refund`, offered only when a question is waiting. Add its name to all three tool lists, or it gets counted as a Linear call.
- [x] `reasonToHoldBack`: a reply about a refund may go out in Auto only when the gate wrote the decision.
- [x] Tests: each gate row, a repeated turn, expired and swapped passes, both engines, preview saves nothing.

### Task 4: Approval

Files: new Rails `ai_agents/actions_controller.rb`, `app/services/magpie/actions_client.rb`, `config/routes.rb`, new `MagpieActionCard.vue` above `ReplyBox` in `MessagesView.vue`, `api/aiAgent.js`, `en.yml`, `en.json`

- [x] `index`, `approve`, `reject`, `done_by_hand`, `cancel`, `try_again` and `settle`. This controller skips the admin-only check and requires access to the conversation instead.
- [x] Rails sends the user's id, name, whether they're an admin, and their team ids. The agent decides whether they may approve.
- [x] The card shows both payments, the amount, the customer's yes with a link to the message, warnings, and the exact message that will be sent, which the approver can edit. That also covers other languages.
- [x] Load it when the conversation opens and again when a new message arrives. Every state change posts a note, so the card stays current without polling.
- [x] Tests: agent, admin, team member, outsider, another account, old fingerprint, already decided.

### Task 5: Refund by hand, checked by Magpie. First safe stop

Files: new `agent/src/jobs/run-action.ts`, `agent/src/jobs/action-sweep.ts` and `agent/src/actions/tell.ts`, `queue.ts`, `worker.ts`, `pause.ts`, `trust.ts`

- [x] "Approve and open Stripe" moves it to `by_hand` and opens the payment. "I've refunded it" checks Stripe right away.
- [x] The sweep: due checks, reminders, expiry and unfinished messages.
- [x] `node dist/pause.js actions on`, and `all` pauses actions too.
- [x] The customer message and the team note, each sent once.
- [x] Tests with a fake clock: 4h, 24h, 72h, 7 days, refund found at the third check, and a crash between the refund and the message.

### Task 6: Giving conversations back

Files: `repo.ts`, `trust.ts`, `http.ts`, `jobs/turn.ts`

- [ ] Add `with_people`, and make `handed_off` history only.
- [ ] Clear `with_people` and the reply count on resolve, using an update of just those columns. `saveConversationState` writes the whole row today, so a running turn could undo it.
- [ ] Skip messages a teammate already answered when Magpie returns.
- [ ] Don't count action replies toward the limit. The count is written in two places: `countAutoReply` and the state saved after sending.
- [ ] Tests: hand off, resolve and return; resolve during a running turn; the Solved by Magpie number doesn't change.

### Task 7: Refund by API, behind the switch

Files: new `agent/src/actions/stripe-refund.ts`, `run-action.ts`, settings on the Tools page

- [ ] Section 7 exactly, with the key encrypted by the existing `crypto.ts`.
- [ ] On save, check that the key starts with `rk_`, that test or live matches, and that it can read a payment from the connected account.
- [ ] A fake Stripe for tests that can drop the connection **after** saving the refund. That's the most important test here.
- [ ] Tests: each row of the answer table, worker killed at each of the seven steps, two workers at once, and 24 hours passing. After every one, count the refunds in the fake: never more than one.
- [ ] In the Stripe test account: success, already refunded, disputed, and pulling the network mid-request.

### Task 8: Privacy, docs and a full pass

- [x] Clear action details in `blankConversations` (`shopify-privacy.ts`).
- [ ] Add a decision record, a runbook for `unknown`, and update `docs/ai-agent-plan.md` and `docs/phase-3.md`.
- [ ] Fix the refund wording on the site so both pages say the same thing.
- [ ] Run all four suites, then the 40 trial cases on the engine you use in production.

### Task 9, only if there's time: two more connections

- [ ] Let `team_data_tools` accept more than Linear, with an approved list of tools per app.
- [ ] Add Sentry and GitLab. See section 12.

## 12. The remaining connections

There are three kinds, and the kind decides how risky they are:

- **Customer data:** each lookup must be locked to the verified email, so each app needs its own code, like HubSpot's.
- **Team data:** works like Linear, using the app's own read-only tools.
- **Documents:** imported into Magpie's knowledge.

| Order | App | Kind | Way in | What we know |
|---|---|---|---|---|
| Waiting on you | Shopify, HubSpot | Customer | Built | Shopify needs its app registered. HubSpot needs Composio keys and a first real test |
| 1 | GitLab | Team | Its MCP server | Self-registration confirmed |
| 1 | Sentry | Team | Its MCP server | Self-registration reported by another company's docs |
| 2 | Jira | Team | Atlassian, already used for Confluence | Needs Jira permissions added and teams to reconnect |
| 2 | GitHub | Team | Its MCP server | Has a read-only setting. Probably needs our own GitHub app |
| 2 | Attio | Customer | Its MCP server or Composio | Self-registration confirmed by Attio |
| 2 | Paddle | Customer | Its API | The team pastes a limited key |
| 3 | Chargebee | Customer | Its API or MCP server | Sign-in works, except on multi-entity sites |
| 3 | PayPal, Square | Customer | Their APIs | Square only allows approved apps on its MCP server |
| 3 | Pipedrive | Customer | Its MCP server or Composio | Composio's own pages disagree on sign-in |
| 3 | Recharge, ShipStation | Customer | Their APIs | Recharge needs a partner app. ShipStation uses a key |
| 3 | Vercel | Team | Its MCP server | Only accepts approved apps |
| 4 | Datadog | Team | Its MCP server | Self-registration confirmed. Logs can hold other customers' data, so it needs filtering first |
| 4 | Supabase, Airtable, PostHog | Customer | Custom per team | Tables differ for every team, so each needs a field picker |
| 4 | Box | Documents | Import | Not checked |
| 4 | Omniscient | Customer | Not checked | Not checked |
| Done | Confluence, Notion | Documents | Built | |

Until an app has its own connection, a team can use a **custom connector** if its API can look up one customer by email in the address with a fixed key.

**The main risk with team data:** these tools can return private code, error details or other customers' information. Each one gets an approved tool list, and Magpie is told to share only whether an issue is known and its status.

**Later work:** MCP sign-in is moving from self-registration toward a newer method called Client ID Metadata Documents. Our code only supports the first, so plan for the second before group 3.

## 13. Before turning it on for a real team

1. The `rk_` key stays off. Start with `by_hand`.
2. Turn it on for your own account, with real test-mode duplicates.
3. Run one full refund, one rejection, and one that nobody answers. Shorten the timers for that last one.
4. Run `pause.js actions on` and check that nothing moves.
5. Turn it on for one team and read every action for a week.
6. Move to `stripe_key` after 20 refunds by hand with no surprises.

**To undo it:** pause actions, then set `refunds_enabled` to false. The new columns are ignored by the old code. Before rolling back the code, settle anything in `running`, `settling` or `unknown`.

**Watch for:** any `unknown`, any approval older than 24 hours, any action held for more than 10 minutes, and any payment with two refunds. That last number must always be zero.

## 14. Monthly cost

This assumes 20 refund requests per team each month, with two extra Magpie replies each at the $0.004 a turn measured in `docs/phase-3.md`. The 20 is a guess, so replace it once you have real numbers.

| | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Refund requests | 1,000 | 10,000 |
| Claude | $8 | $80 |
| Servers | $0 more | $0 more |
| Stripe API calls | $0 (check) | $0 (check) |
| **Added** | **about $8** | **about $80** |

The gate, approvals, retries and messages use no AI. Teams should also know that Stripe may keep the original processing fee on a refund (check).

## 15. Needed from you

| What | Needed for | Default if you don't say |
|---|---|---|
| A Stripe **test** account Magpie can connect to | Tasks 0 and 7 | Tasks 1 to 6 use made-up data, and nothing goes live |
| "Always approve" or "from $50" | Site wording | Always |
| Which team approves refunds | Each team's setting | Admins only |
| Which engine production runs | Final trial | Test both |

## Sources

[PaymentIntent fields](https://docs.stripe.com/api/payment_intents/object) · [Create a refund](https://docs.stripe.com/api/refunds/create) · [Refund object](https://docs.stripe.com/api/refunds/object) · [Refunds guide](https://docs.stripe.com/refunds) · [Idempotent requests](https://docs.stripe.com/api/idempotent_requests) · [Low-level errors](https://docs.stripe.com/error-low-level) · [Stripe MCP](https://docs.stripe.com/mcp) · [API keys](https://docs.stripe.com/keys) · [Square MCP](https://developer.squareup.com/docs/mcp) · [Chargebee MCP](https://www.chargebee.com/docs/billing/2.0/ai-in-chargebee/chargebee-mcp) · [Paddle MCP sign-in](https://developer.paddle.com/changelog/2026/paddle-mcp-oauth/) · [Attio MCP](https://attio.com/engineering/blog/building-the-attio-mcp-server) · [Sentry MCP, by Nango](https://nango.dev/docs/api-integrations/sentry-mcp) · [Recharge partner apps](https://docs.getrecharge.com/docs/partner-apps) · [Pipedrive on Composio](https://docs.composio.dev/kb/guide/toolkits-pipedrive)
