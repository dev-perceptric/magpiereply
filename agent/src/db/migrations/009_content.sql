-- AI Agent tab, Content: snippets, a "Use for Magpie" switch on every source and help center, and knowledge gaps.

alter table agent.knowledge_sources add column title text;
alter table agent.knowledge_sources add column use_for_magpie boolean not null default true;
alter table agent.knowledge_sources add column updated_at timestamptz not null default now();
alter table agent.knowledge_sources drop constraint knowledge_sources_kind_check;
alter table agent.knowledge_sources drop constraint knowledge_sources_check;
alter table agent.knowledge_sources add constraint knowledge_sources_kind_check check (kind in ('website', 'file', 'snippet'));
alter table agent.knowledge_sources add constraint knowledge_sources_check
  check ((kind = 'website' and url is not null) or (kind = 'file' and file_name is not null) or (kind = 'snippet' and title is not null));

-- The help centers of a team, as the last sync read them.
create table agent.portals (
  team_id bigint not null references agent.teams (id) on delete cascade,
  slug text not null,
  name text not null,
  articles integer not null default 0,
  use_for_magpie boolean not null default true,
  synced_at timestamptz,
  primary key (team_id, slug)
);

-- Questions Magpie could not answer well, for the team to fill in.
create table agent.gaps (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  conversation_id bigint not null,
  run_id bigint,
  question text not null,
  answer text,
  status text not null default 'open' check (status in ('open', 'dismissed', 'done')),
  created_at timestamptz not null default now(),
  unique (team_id, conversation_id)
);
create index gaps_team_status_idx on agent.gaps (team_id, status, id desc);
