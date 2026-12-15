-- Question sets: a team keeps test questions with expected answers, and a run answers each with the draft Train.
create table agent.test_questions (
  id bigserial primary key,
  team_id bigint references agent.teams (id) on delete cascade,
  question text not null,
  expected text not null,
  created_at timestamptz not null default now()
);
create index test_questions_team_idx on agent.test_questions (team_id, id);

alter table agent.eval_runs drop constraint eval_runs_kind_check;
alter table agent.eval_runs add constraint eval_runs_kind_check check (kind in ('replay', 'questions'));

alter table agent.eval_cases alter column conversation_id drop not null;
alter table agent.eval_cases add column question_id bigint references agent.test_questions (id) on delete set null;
