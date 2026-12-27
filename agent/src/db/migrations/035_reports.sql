-- When Magpie first solved a chat on its own, and when the customer first came back after that. The reports use them to
-- say how long it took and whether it stayed solved.
alter table agent.conversations add column solved_at timestamptz;
alter table agent.conversations add column reopened_at timestamptz;
update agent.conversations set solved_at = resolved_at
 where resolved_at is not null and auto_replies > 0 and not person_replied and not handed_off;
create index conversations_team_created_idx on agent.conversations (team_id, created_at);
