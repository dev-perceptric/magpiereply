-- Content imports: Shopify, Zendesk, Intercom, Notion and Confluence become kinds of knowledge source.

alter table agent.knowledge_sources add column settings jsonb not null default '{}';
alter table agent.knowledge_sources add column found integer;
alter table agent.knowledge_sources drop constraint knowledge_sources_kind_check;
alter table agent.knowledge_sources drop constraint knowledge_sources_check;
alter table agent.knowledge_sources add constraint knowledge_sources_kind_check
  check (kind in ('website', 'file', 'snippet', 'shopify', 'zendesk', 'intercom', 'notion', 'confluence'));
alter table agent.knowledge_sources add constraint knowledge_sources_check
  check (
    (kind = 'website' and url is not null)
    or (kind = 'file' and file_name is not null)
    or (kind = 'snippet' and title is not null)
    or (kind = 'zendesk' and url is not null)
    or kind in ('shopify', 'intercom', 'notion', 'confluence')
  );

-- A team has at most one import of each kind.
create unique index knowledge_sources_one_import on agent.knowledge_sources (team_id, kind)
  where kind in ('shopify', 'zendesk', 'intercom', 'notion', 'confluence');
