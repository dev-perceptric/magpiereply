-- Answers: what customers ask this business most, and what its content says to each question. Chat reads the content
-- itself, so these are for voice agents, for showing what's covered, and for asking the team about the rest.

alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check check (kind in ('preview', 'build', 'ask', 'draft', 'answers', 'recheck'));

create table agent.answer_runs (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  status text not null default 'working' check (status in ('working', 'ready', 'failed')),
  error text,
  usage_id bigint,
  -- The past conversations to read. Cleared when the run ends.
  input jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index answer_runs_team_idx on agent.answer_runs (team_id, id desc);
create unique index answer_runs_working_idx on agent.answer_runs (team_id) where status = 'working';

create table agent.answers (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  question text not null,
  topic text not null,
  -- found: the content says it. conflict: two places disagree. missing: nothing says it. live: looked up when asked.
  -- answered: a person wrote it, as a snippet. skipped: a person chose not to for now.
  kind text not null check (kind in ('found', 'conflict', 'missing', 'live', 'answered', 'skipped')),
  answer text not null default '',
  sources jsonb not null default '[]',
  options jsonb not null default '[]',
  -- How many past conversations asked it.
  asked int not null default 0,
  money boolean not null default false,
  -- One of the few the team is asked about. The rest wait in the list.
  ask boolean not null default false,
  -- The page no longer says what the answer came from, so it's checked again.
  stale boolean not null default false,
  -- The snippet that holds a person's answer. Deleting it in Content deletes this too.
  snippet_id bigint references agent.knowledge_sources (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index answers_team_idx on agent.answers (team_id, id);
create index answers_snippet_idx on agent.answers (snippet_id);
