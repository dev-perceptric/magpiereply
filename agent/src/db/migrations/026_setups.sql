-- One-button setup: reads the team's content, finds answers and drafts the agent, then fills in the Train draft.

create table agent.setups (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  status text not null default 'working' check (status in ('working', 'ready', 'failed')),
  -- reading: the content is still coming in. learning: finding answers and drafting, side by side.
  stage text not null default 'reading' check (stage in ('reading', 'learning')),
  error text,
  -- The month's places it holds, one for the draft and one for the answers. No answers one: they're left as they are.
  build_usage_id bigint,
  answers_usage_id bigint,
  answer_run_id bigint references agent.answer_runs (id) on delete set null,
  set_id bigint references agent.change_sets (id) on delete set null,
  -- The past conversations to read. Cleared when it ends.
  input jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index setups_team_idx on agent.setups (team_id, id desc);
create unique index setups_working_idx on agent.setups (team_id) where status = 'working';
