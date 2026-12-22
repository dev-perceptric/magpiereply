-- The sections a build couldn't draft, so the review can say the setup isn't complete.
alter table agent.change_sets add column missed_sections text[] not null default '{}';
