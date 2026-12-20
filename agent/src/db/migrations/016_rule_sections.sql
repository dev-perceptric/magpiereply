-- Policies grew three companion sections: observations, saved replies and the glossary.
alter table agent.train_sections drop constraint train_sections_section_check;
alter table agent.train_sections add constraint train_sections_section_check
  check (section in ('basics', 'guidance', 'customer_data', 'attributes', 'escalation', 'procedures', 'observations', 'saved_replies', 'glossary'));
