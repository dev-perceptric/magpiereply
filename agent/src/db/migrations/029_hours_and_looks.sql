-- When Magpie answers on a channel, and how it looks to customers there.
alter table agent.inbox_settings add column hours text not null default 'anytime' check (hours in ('anytime', 'business_hours', 'after_hours'));
alter table agent.inbox_settings add column handoff_message text not null default '';
alter table agent.inbox_settings add column show_sources boolean not null default false;
-- Channels that exist today keep their greeting and look; a channel added from now on starts with both on.
alter table agent.inbox_settings add column hold_templates boolean not null default false;
alter table agent.inbox_settings alter column hold_templates set default true;
alter table agent.inbox_settings add column ai_label boolean not null default false;
alter table agent.inbox_settings alter column ai_label set default true;

-- Hours are checked when a chat starts or comes back, so Magpie doesn't leave halfway through one.
alter table agent.conversations add column in_hours boolean not null default false;
