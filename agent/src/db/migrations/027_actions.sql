-- Actions Magpie proposes and a person approves. Refunding a duplicate Stripe charge is the first.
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
  -- Both payments as the gate saw them, and what the approver should look at.
  details jsonb not null default '{}',
  -- What the approver decides on. A click on a card that shows something else is refused.
  fingerprint text not null,
  status text not null check (status in ('awaiting_customer', 'awaiting_approval', 'by_hand', 'settling',
    'succeeded', 'already_done', 'declined', 'rejected', 'expired', 'blocked', 'failed')),
  reason text,
  -- The customer's newest message when this was proposed: the question and the answer both come later.
  proposed_message_id bigint not null,
  asked_message_id bigint,
  times_asked int not null default 0,
  answered_message_id bigint,
  decided_by_id bigint,
  decided_by_name text,
  -- Sent to the customer once the refund is confirmed. The approver can edit it.
  customer_message text not null,
  -- When it entered this status. Reminders and checks count from here.
  status_since timestamptz not null,
  next_check_at timestamptz,
  created_at timestamptz not null,
  finished_at timestamptz
);
-- One open or successful action per payment, however many turns, conversations or people try.
create unique index actions_target_idx on agent.actions (team_id, kind, target_id)
  where status in ('awaiting_customer', 'awaiting_approval', 'by_hand', 'settling', 'succeeded');
create index actions_conversation_idx on agent.actions (team_id, conversation_id, id desc);
create index actions_customer_idx on agent.actions (team_id, customer_email, created_at desc);
create index actions_due_idx on agent.actions (next_check_at) where next_check_at is not null;

create table agent.action_events (
  id bigserial primary key,
  action_id bigint not null references agent.actions (id) on delete cascade,
  from_status text,
  to_status text not null,
  actor text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null
);
create index action_events_action_idx on agent.action_events (action_id, id);

-- What an action still has to tell people. Saved together with the change it's about, so a crash never loses one.
create table agent.action_messages (
  id bigserial primary key,
  action_id bigint not null references agent.actions (id) on delete cascade,
  audience text not null check (audience in ('customer', 'team')),
  content text not null,
  -- For the team: who gets the conversation, and how urgent it is.
  assign_team_id bigint,
  priority text check (priority in ('high', 'urgent')),
  -- Someone has to do something, so the conversation is opened: in Auto mode it can still be filed as Pending.
  needs_person boolean not null default false,
  attempts int not null default 0,
  -- Null once it's sent, or given up on.
  next_try_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null
);
create index action_messages_action_idx on agent.action_messages (action_id, id);
create index action_messages_due_idx on agent.action_messages (next_try_at) where next_try_at is not null;

alter table agent.teams
  add column refunds_enabled boolean not null default false,
  -- The app team that approves refunds. Without one, only administrators can.
  add column refund_team_id bigint;

alter table agent.flags drop constraint flags_name_check;
alter table agent.flags add constraint flags_name_check check (name in ('auto_paused', 'all_paused', 'actions_paused'));
