-- The site a connection belongs to, for apps signed in to per site (Shopify's shop domain). Null for the others.

alter table agent.connections add column site text;
