-- What Magpie remembers about a customer after their chat. The app keeps the memories; this only counts what they cost.
alter table agent.usage drop constraint usage_kind_check;
alter table agent.usage add constraint usage_kind_check
  check (kind in ('preview', 'build', 'ask', 'draft', 'answers', 'recheck', 'quiet', 'staff', 'learn', 'memory'));
