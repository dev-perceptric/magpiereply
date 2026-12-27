-- Magpie's help for staff: the reply box buttons and Ask Magpie.
alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check
  check (kind in ('preview', 'build', 'ask', 'draft', 'answers', 'recheck', 'quiet', 'staff'));
