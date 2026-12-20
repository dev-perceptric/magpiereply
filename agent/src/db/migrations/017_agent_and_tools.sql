-- Two more Train sections (agent, tools), and tool calls count as uses.
alter table agent.train_sections drop constraint train_sections_section_check;
alter table agent.train_sections add constraint train_sections_section_check
  check (section in ('basics', 'guidance', 'customer_data', 'attributes', 'escalation', 'procedures', 'observations', 'saved_replies', 'glossary', 'agent', 'tools'));
alter table agent.item_uses drop constraint item_uses_kind_check;
alter table agent.item_uses add constraint item_uses_kind_check
  check (kind in ('guidance', 'rule', 'procedure', 'source', 'tool'));
