-- Who has a conversation now. handed_off keeps saying whether Magpie ever handed it to people, for the numbers.
alter table agent.conversations add column with_people boolean not null default false;
update agent.conversations set with_people = true where handed_off and resolved_at is null;

-- Magpie's own answers since the conversation was last resolved or given back, for the reply limit.
-- auto_replies stays the total.
alter table agent.conversations add column open_replies integer not null default 0;
update agent.conversations set open_replies = auto_replies where resolved_at is null;

-- When to look at a chat whose customer went quiet after Magpie's answer. Set with each answer, cleared once decided.
alter table agent.conversations add column inbox_id bigint;
alter table agent.conversations add column quiet_check_at timestamptz;
create index conversations_quiet_idx on agent.conversations (quiet_check_at) where quiet_check_at is not null;

-- Every hand-off with why it happened, one row each.
create table agent.handoffs (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  conversation_id bigint not null,
  inbox_id bigint,
  reason text not null check (reason in ('asked_for_person', 'missing_knowledge', 'not_set_up', 'team_rule', 'upset_or_legal',
    'tool_failed', 'unreadable_file', 'went_quiet', 'reply_limit', 'spending_limit', 'other')),
  created_at timestamptz not null default now()
);
create index handoffs_team_created_idx on agent.handoffs (team_id, created_at);
create index handoffs_conversation_idx on agent.handoffs (team_id, conversation_id);

alter table agent.inbox_settings add column max_replies integer not null default 2 check (max_replies between 2 and 10);
-- Channels that exist today keep waiting for the customer; a channel added from now on is looked after.
alter table agent.inbox_settings add column quiet_action text not null default 'off' check (quiet_action in ('off', 'review'));
alter table agent.inbox_settings alter column quiet_action set default 'review';
alter table agent.inbox_settings add column quiet_minutes integer not null default 60 check (quiet_minutes between 10 and 1440);
alter table agent.inbox_settings add column quiet_message text not null default '';

alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check
  check (kind in ('preview', 'build', 'ask', 'draft', 'answers', 'recheck', 'quiet'));
