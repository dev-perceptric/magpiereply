-- AI drafting: Ask AI, Draft with AI, Build my agent and the MCP server write change sets. A change waits as a draft
-- until a person keeps or drops it; nothing here touches the Train draft by itself.

alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check check (kind in ('preview', 'build', 'ask', 'draft'));

create table agent.change_sets (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  origin text not null check (origin in ('build', 'draft', 'ask', 'mcp')),
  section text,
  request text,
  turn_id bigint,
  status text not null default 'working' check (status in ('working', 'ready', 'failed')),
  stage text,
  input jsonb,
  error text,
  dropped integer not null default 0,
  usage_id bigint,
  created_by text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index change_sets_team_idx on agent.change_sets (team_id, id desc);

create table agent.changes (
  id bigserial primary key,
  set_id bigint not null references agent.change_sets (id) on delete cascade,
  team_id bigint not null references agent.teams (id) on delete cascade,
  position integer not null,
  section text not null,
  op text not null check (op in ('add', 'update', 'remove')),
  item_id text,
  value jsonb,
  before jsonb,
  reason text not null default '',
  sources jsonb not null default '[]',
  conflicts jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending', 'kept', 'dropped')),
  decided_by text,
  decided_at timestamptz
);
create index changes_set_idx on agent.changes (set_id, position);
create index changes_pending_idx on agent.changes (team_id) where status = 'pending';

create table agent.mcp_keys (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  created_by text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
