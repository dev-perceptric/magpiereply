alter table agent.conversations add column attributes jsonb not null default '{}';
