-- Which team connected which Shopify store, and since when. Shopify sends its privacy requests (see or delete a
-- customer's data, delete a store's data) with only the store's address, and shop/redact comes 48 hours after an
-- uninstall, when the team may have disconnected the store already. So this outlives the row in agent.connections.

create table agent.shopify_stores (
  team_id bigint not null references agent.teams (id) on delete cascade,
  shop text not null,
  connected_at timestamptz not null default now(),
  primary key (team_id, shop)
);
create index shopify_stores_shop_idx on agent.shopify_stores (shop);

insert into agent.shopify_stores (team_id, shop, connected_at)
select team_id, site, connected_at from agent.connections
where provider = 'shopify' and site is not null and connected_at is not null;
