-- Voice agents: phone agents with their own training, separate from the chat agent. Cartesia runs the calls.

create table agent.voice_agents (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  -- What admins are editing, and what callers hear. live is null until the first publish.
  draft jsonb not null,
  live jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  -- The agent that answers calls, and the private copy that test calls use.
  cartesia_agent_id text unique,
  cartesia_test_id text unique
);
create index voice_agents_team_idx on agent.voice_agents (team_id, id);

create table agent.voice_numbers (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  voice_agent_id bigint references agent.voice_agents (id) on delete set null,
  number text not null,
  label text not null,
  kind text not null check (kind in ('cartesia', 'twilio')),
  cartesia_id text not null unique,
  created_at timestamptz not null default now()
);
create index voice_numbers_team_idx on agent.voice_numbers (team_id, id);

-- The Twilio accounts a team linked. Cartesia allows one link per account and region, so this says whose it is.
create table agent.voice_twilio_accounts (
  account_sid text not null,
  region text not null,
  team_id bigint not null references agent.teams (id) on delete cascade,
  cartesia_id text not null unique,
  primary key (account_sid, region)
);

create table agent.voice_calls (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  voice_agent_id bigint references agent.voice_agents (id) on delete set null,
  cartesia_call_id text not null unique,
  test boolean not null default false,
  from_number text,
  to_number text,
  started_at timestamptz not null default now(),
  -- Null until the call ends.
  seconds int,
  outcome text check (outcome in ('answered', 'message', 'transferred', 'dropped', 'silent')),
  summary text,
  transcript jsonb not null default '[]',
  -- What the agent wrote down with take_message.
  message jsonb,
  recorded boolean not null default false,
  conversation_id bigint,
  -- The caller check: the code we emailed, and the address once they read it back.
  check_email text,
  check_hash text,
  check_expires_at timestamptz,
  check_attempts int not null default 0,
  check_sent int not null default 0,
  verified_email text,
  created_at timestamptz not null default now()
);
create index voice_calls_team_idx on agent.voice_calls (team_id, id desc);
create index voice_calls_agent_idx on agent.voice_calls (voice_agent_id, created_at);

-- What Cartesia keeps for one agent: a pronunciation list, documents and their folder.
create table agent.voice_objects (
  voice_agent_id bigint not null references agent.voice_agents (id) on delete cascade,
  kind text not null check (kind in ('dictionary', 'folder', 'document')),
  key text not null,
  cartesia_id text not null,
  primary key (voice_agent_id, kind, key)
);

-- What every agent shares: the call tools and the call-ended webhook. hash says when one needs an update.
create table agent.voice_shared (
  key text primary key,
  cartesia_id text not null,
  hash text not null,
  secret_enc text
);

-- Things to delete in Cartesia. A row stays until the delete works.
create table agent.voice_removals (
  cartesia_id text primary key,
  kind text not null check (kind in ('agent', 'dictionary', 'folder', 'document')),
  created_at timestamptz not null default now()
);

-- A question a voice agent couldn't answer waits for an answer the same way a chat one does.
alter table agent.gaps add column voice_agent_id bigint references agent.voice_agents (id) on delete set null;
