-- MCP keys end on their own, can be read only, and can only be used so often. Keys made before this end 90 days after it runs.
alter table agent.mcp_keys add column expires_at timestamptz not null default now() + interval '90 days';
alter table agent.mcp_keys add column access text not null default 'suggest' check (access in ('read', 'suggest'));
alter table agent.mcp_keys add column window_started_at timestamptz not null default now();
alter table agent.mcp_keys add column window_calls integer not null default 0;
alter table agent.mcp_keys add column revoked_by text;
