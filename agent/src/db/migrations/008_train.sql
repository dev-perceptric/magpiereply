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

-- The old instructions held up to 4,000 characters, but one guideline holds 1,000. Cut them into guidelines of at most
-- 1,000 characters, at a paragraph break if there is one in reach, else at the end of a sentence, else at a space.
-- At most 8,000 characters and 40 guidelines carry over, which is all the Guidance section can hold.
with recursive walk (team_id, state, n, piece, rest) as (
  select team_id, state, 0, '', left(btrim(instructions, E' \t\r\n'), 8000)
    from agent.behaviors
  union all
  select w.team_id, w.state, w.n + 1, btrim(cut.raw, E' \t\r\n'), ltrim(substr(w.rest, length(cut.raw) + 1), E' \t\r\n')
    from walk w
    cross join lateral (
      select case when length(w.rest) <= 1000 then w.rest
                  else coalesce(
                    substring(left(w.rest, 1000) from '^.*\n\s*\n'),
                    substring(left(w.rest, 1000) from '^.*[.!?]\s'),
                    substring(left(w.rest, 1000) from '^.*\s'),
                    left(w.rest, 1000)
                  ) end as raw
    ) cut
   where w.rest <> '' and w.n < 40
)
insert into agent.train_sections (team_id, state, section, value, updated_at)
select b.team_id, b.state, 'guidance',
       jsonb_build_object('items', coalesce((
         select jsonb_agg(jsonb_build_object(
                  'id', 'migrated-instructions-' || w.n,
                  'category', 'other',
                  'title', case when w.n = 1 then 'Your instructions' else 'Your instructions (' || w.n || ')' end,
                  'text', w.piece,
                  'enabled', true) order by w.n)
           from walk w
          where w.team_id = b.team_id and w.state = b.state and w.n > 0
       ), '[]'::jsonb)),
       b.updated_at
  from agent.behaviors b;

insert into agent.train_sections (team_id, state, section, value, updated_at)
select b.team_id, b.state, 'escalation',
       jsonb_build_object('rules', '[]'::jsonb, 'guidance', coalesce((
         select jsonb_agg(jsonb_build_object('id', 'migrated-' || r.n, 'text', r.rule, 'enabled', true) order by r.n)
           from jsonb_array_elements_text(b.handoff_rules) with ordinality as r(rule, n)
          where btrim(r.rule, E' \t\r\n') <> ''
       ), '[]'::jsonb)),
       b.updated_at
  from agent.behaviors b;

drop table agent.behaviors;
