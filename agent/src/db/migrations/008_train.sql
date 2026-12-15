-- AI Agent tab, Train area: every Train section is one draft row and one live row. Publishing copies every draft
-- section to live in one transaction, and only the live rows reach customers.
create table agent.train_sections (
  team_id bigint not null references agent.teams (id) on delete cascade,
  state text not null check (state in ('draft', 'live')),
  section text not null check (section in ('basics', 'guidance', 'customer_data', 'attributes', 'escalation', 'procedures')),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (team_id, state, section)
);

-- Carry over what teams already wrote on the Behavior page.
insert into agent.train_sections (team_id, state, section, value, updated_at)
select team_id, state, 'basics', jsonb_build_object('name', name, 'tone', tone, 'length', 'standard'), updated_at
  from agent.behaviors;

insert into agent.train_sections (team_id, state, section, value, updated_at)
select team_id, state, 'guidance',
       case when btrim(instructions) = '' then jsonb_build_object('items', '[]'::jsonb)
            else jsonb_build_object('items', jsonb_build_array(jsonb_build_object(
              'id', 'migrated-instructions', 'category', 'other', 'title', 'Your instructions',
              'text', instructions, 'enabled', true))) end,
       updated_at
  from agent.behaviors;

insert into agent.train_sections (team_id, state, section, value, updated_at)
select b.team_id, b.state, 'escalation',
       jsonb_build_object('rules', '[]'::jsonb, 'guidance', coalesce((
         select jsonb_agg(jsonb_build_object('id', 'migrated-' || r.n, 'text', r.rule, 'enabled', true) order by r.n)
           from jsonb_array_elements_text(b.handoff_rules) with ordinality as r(rule, n)
       ), '[]'::jsonb)),
       b.updated_at
  from agent.behaviors b;

drop table agent.behaviors;
