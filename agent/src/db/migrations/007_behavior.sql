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
-- Channels that were already on keep the team's mode, so a team on Auto stays on Auto. A team switched off keeps
-- Draft on its channels, ready for when it's switched back on. Channels that were off are off.
update agent.inbox_settings s
   set mode = case when not s.enabled then 'off' when t.mode = 'auto' then 'auto' else 'draft' end
  from agent.teams t
 where t.id = s.team_id;

-- Spending that isn't a customer conversation: try-outs from the AI Agent tab. It counts toward the monthly cap,
-- never toward what a team is billed, and also limits how many try-outs a team can run in an hour.
create table agent.usage (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  kind text not null check (kind in ('preview')),
  cost_usd numeric(12, 5) not null default 0,
  created_at timestamptz not null default now()
);
create index usage_team_created on agent.usage (team_id, created_at);
