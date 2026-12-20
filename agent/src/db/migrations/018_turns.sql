-- One record per AI turn: what the customer wrote, what Magpie matched, did and said, and what it cost.
create table agent.turns (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  run_id bigint references agent.runs (id) on delete set null,
  conversation_id bigint not null,
  inbox_id bigint,
  created_at timestamptz not null default now(),
  channel text not null,
  engine text not null,
  mode text not null,
  outcome text not null,
  handoff boolean not null default false,
  labels text[] not null default '{}',
  cost_usd numeric(12,5) not null default 0,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  seconds numeric(8,2),
  reply text,
  customer_message text,
  matched jsonb not null default '[]',
  tools jsonb not null default '[]',
  sources jsonb not null default '[]',
  "check" jsonb,
  usage jsonb not null default '[]'
);
create index turns_team_created_idx on agent.turns (team_id, created_at desc);
create index turns_conversation_idx on agent.turns (team_id, conversation_id, id);

-- The most one conversation may spend; null means no cap.
alter table agent.teams add column conversation_cap_usd numeric(10,2);
