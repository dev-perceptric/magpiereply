-- Every publish is a numbered release that keeps a copy of every live section, so a team can roll back.
create table agent.releases (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  number integer not null,
  note text not null default '',
  sections text[] not null,
  snapshot jsonb not null,
  published_by text,
  rolled_back_from integer,
  created_at timestamptz not null default now(),
  unique (team_id, number)
);

-- What each customer turn used, for the Used / Solved / Handed off columns.
create table agent.item_uses (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  conversation_id bigint not null,
  kind text not null check (kind in ('guidance', 'rule', 'procedure', 'source')),
  item_id text not null,
  used_at timestamptz not null default now()
);
create index item_uses_team_kind_idx on agent.item_uses (team_id, kind, used_at);
