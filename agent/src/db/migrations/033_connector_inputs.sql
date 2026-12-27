-- Connectors that take details from the customer, and connectors that change something. A change waits for a person's
-- approval, like a refund.
alter table agent.custom_connectors
  add column method text not null default 'GET' check (method in ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')),
  -- What Magpie asks the customer for: [{ name, kind, ask }]. Each name is a {{placeholder}} in the address or body.
  add column inputs jsonb not null default '[]',
  add column body text,
  -- Sent to the customer once an approved change went through. The approver can edit it.
  add column done_message text,
  -- The app team that approves its changes. Without one, only administrators can.
  add column approver_team_id bigint;

alter table agent.actions
  drop constraint actions_kind_check,
  add constraint actions_kind_check check (kind in ('stripe_refund', 'connector_change')),
  alter column original_id drop not null,
  alter column amount_minor drop not null,
  alter column currency drop not null,
  add constraint actions_refund_check check (kind <> 'stripe_refund' or (original_id is not null and amount_minor is not null and currency is not null)),
  add column connector_id bigint references agent.custom_connectors (id) on delete set null;

-- A refund happens once per payment. A change can be made again later, such as skipping another delivery.
drop index agent.actions_target_idx;
create unique index actions_target_idx on agent.actions (team_id, kind, target_id)
  where status in ('awaiting_customer', 'awaiting_approval', 'by_hand', 'settling') or (status = 'succeeded' and kind = 'stripe_refund');
