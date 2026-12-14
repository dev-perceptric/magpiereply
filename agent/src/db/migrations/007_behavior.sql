-- AI Agent tab: how each team wants Magpie to sound and act. Admins edit the draft; publishing copies it to live,
-- and only the live copy reaches customers.
create table agent.behaviors (
  team_id bigint not null references agent.teams (id) on delete cascade,
  state text not null check (state in ('draft', 'live')),
  name text not null default 'Magpie',
  tone text not null default 'neutral' check (tone in ('warm', 'neutral', 'formal')),
  instructions text not null default '',
  handoff_rules jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (team_id, state)
);

-- Each channel gets its own mode. The team's mode stays as the master switch: off silences every channel.
alter table agent.inbox_settings add column mode text not null default 'draft' check (mode in ('off', 'draft', 'auto'));
