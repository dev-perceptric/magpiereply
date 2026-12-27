-- What Magpie read in a customer's picture, so it's looked at once and later turns still know. What was said in a voice
-- note lives with the message in the app, where the team reads it too.
create table agent.pictures_read (
  team_id bigint not null references agent.teams (id) on delete cascade,
  attachment_id bigint not null,
  conversation_id bigint not null,
  shows text not null,
  words text not null default '',
  created_at timestamptz not null default now(),
  primary key (team_id, attachment_id)
);
create index pictures_read_conversation_idx on agent.pictures_read (team_id, conversation_id);
create index pictures_read_created_idx on agent.pictures_read (created_at);

-- Both start off. Personal data can't be hidden inside a picture, so an admin decides.
alter table agent.inbox_settings add column read_pictures boolean not null default false;
alter table agent.inbox_settings add column read_voice_notes boolean not null default false;
