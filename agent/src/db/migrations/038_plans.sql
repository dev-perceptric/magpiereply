-- What the team's paid plan includes, sent by the app. Null when no plan applies.
alter table agent.teams
  add column plan_budget_usd numeric(10,2) check (plan_budget_usd >= 0),
  add column plan_staff_uses integer check (plan_staff_uses >= 0);

-- Whether the reply waiting to go out is an answer, which plans count, or only a hand-off.
alter table agent.conversations add column pending_reply_counts boolean not null default false;

alter table agent.handoffs drop constraint handoffs_reason_check;
alter table agent.handoffs add constraint handoffs_reason_check
  check (reason in ('asked_for_person', 'missing_knowledge', 'not_set_up', 'team_rule', 'upset_or_legal',
    'tool_failed', 'unreadable_file', 'went_quiet', 'reply_limit', 'spending_limit', 'plan_limit', 'other'));
