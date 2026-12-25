-- Lookups: apps signed in to through Composio (HubSpot), and a team's own APIs.

-- Composio keeps these apps' sign-ins; we keep only its id for the team's account. The pending id belongs to a sign-in
-- that hasn't finished, so starting one never breaks the account in use.
alter table agent.connections add column external_id text;
alter table agent.connections add column pending_external_id text;
-- Which of the app's lookups Magpie may use. Null means the app's own defaults.
alter table agent.connections add column enabled_lookups text[];

-- A team's own API, read for one signed-in customer at a time.
create table agent.custom_connectors (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  name text not null,
  purpose text not null,
  -- Holds {{verified_email}}, which only the agent fills in.
  url text not null,
  auth_kind text not null check (auth_kind in ('none', 'bearer', 'header')),
  auth_header text,
  auth_value_enc text,
  -- The parts of the answer Magpie may read. Anything else, new parts included, is dropped.
  fields text[] not null,
  -- The part that must equal the customer's email, when the team picked one.
  email_field text,
  enabled boolean not null default true,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index custom_connectors_team on agent.custom_connectors (team_id);
