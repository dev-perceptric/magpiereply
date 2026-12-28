-- What the plan says about voice. While calls are limited, voice agents take messages and put callers through, and
-- answer nothing themselves. No end means until the app says otherwise.
alter table agent.teams
  add column plan_voice boolean not null default false,
  add column calls_limited_from timestamptz,
  add column calls_limited_until timestamptz;

-- Whether the agent that answers calls is limited right now. The sweep in voice/limits.ts keeps it true to the plan.
alter table agent.voice_agents add column limited boolean not null default false;
