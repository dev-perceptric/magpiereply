-- Who Magpie answers on each channel: everyone, signed-in customers or visitors.
alter table agent.inbox_settings add column audience text not null default 'everyone' check (audience in ('everyone', 'signed_in', 'visitors'));
