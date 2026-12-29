-- A reply Magpie wrote but didn't send, which leaves the chat to people.
alter table agent.handoffs drop constraint handoffs_reason_check;
alter table agent.handoffs add constraint handoffs_reason_check
  check (reason in ('asked_for_person', 'missing_knowledge', 'not_set_up', 'team_rule', 'upset_or_legal',
    'tool_failed', 'unreadable_file', 'went_quiet', 'reply_limit', 'spending_limit', 'plan_limit', 'held_back', 'other'));
