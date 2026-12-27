-- Missed questions become one list. Each chat's question joins the ones that mean the same, and the Answers page shows
-- how many customers asked and what a teammate told them.
alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check
  check (kind in ('preview', 'build', 'ask', 'draft', 'answers', 'recheck', 'quiet', 'staff', 'learn'));

alter table agent.gaps
  -- magpie: Magpie had no answer. person: a teammate answered the chat. wrong: a teammate marked Magpie's answer wrong.
  add column source text not null default 'magpie' check (source in ('magpie', 'person', 'wrong')),
  add column wrong_reply text,
  -- A teammate's own wording for the answer, waiting for an admin.
  add column suggested_by text,
  add column answer_id bigint references agent.answers (id) on delete set null,
  -- When to read the chat for its question. Empty once it's read. The hour gives a teammate time to answer.
  add column learn_at timestamptz default now() + interval '1 hour';
create index gaps_learn_idx on agent.gaps (learn_at) where learn_at is not null;
create index gaps_answer_idx on agent.gaps (answer_id);
update agent.gaps set learn_at = null where status <> 'open';

-- A teammate said this answer is wrong, so a person writes it again.
alter table agent.answers add column wrong boolean not null default false;
