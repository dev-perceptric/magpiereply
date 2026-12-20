-- The daily purge deletes turns by age across every team. Rows arrive in time order, so a small BRIN index on
-- created_at lets that delete skip straight to the old blocks instead of reading the whole table.
create index turns_created_brin_idx on agent.turns using brin (created_at);
