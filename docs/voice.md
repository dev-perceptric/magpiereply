# Voice agents

A voice agent answers a phone number. It's separate from the chat agent: its own voice, instructions, content and procedures. The two share one inbox, one set of customers, the answers on the Answers page and the apps signed in to under Connectors.

Cartesia runs the calls: it hears the caller, runs the language model and speaks. The agent service holds each voice agent's settings and turns them into a Cartesia agent when someone publishes.

## Where things are

| Part | Code |
|---|---|
| Settings, publishing, numbers, tools and calls | `agent/src/voice/` |
| Tables | `agent/src/db/migrations/024_voice_agents.sql` |
| Dashboard endpoints | `app/controllers/api/v1/accounts/ai_agents/voice/` |
| A finished call as a conversation | `app/services/magpie/voice_call_recorder.rb` |
| Screens | `app/javascript/dashboard/routes/dashboard/aiAgent/pages/voice/` |

## How a call works

1. An admin edits a draft, which saves itself. Test calls use the draft on a private copy of the agent. Publish sends it to the agent that answers the phone.
2. During a call, the agent can take a message, transfer to a person or end the call. With Account access on, it can also look up the caller's own records. For that it emails a six-digit code and the caller reads it back, so knowing someone's email address isn't enough.
3. When the call ends, Cartesia sends a signed event. The transcript and a private note with the summary and a link to the recording land in the "Phone calls" inbox. A call that left a message or dropped stays open for a person. The rest are resolved.
4. A question the agent couldn't answer shows up as AI training in that conversation. Saving the answer teaches the chosen agents, and they can use it on the next call.

## Setting it up

1. In Cartesia, make an API key.
2. On the server, add these to `agent-api` and `agent-worker` in `/docker/magpiereply/docker-compose.yml`, with the key itself in `/docker/magpiereply/.env`. Then restart both. A GitHub secret isn't enough, because deploys don't copy secrets to the server:
   - `CARTESIA_API_KEY`: the key. Without it, nothing about voice shows up in the dashboard.
   - `VOICE_ACCOUNTS`: only for accounts without a plan. While billing is on, every account has voice and this can stay empty. While it's off, list account ids such as `1,42`. `all` gives calls to anyone who signs up, with no limit and at our cost.
3. For Account access, also turn on `VERIFICATION_EMAILS` (`docs/phase-3.md`).

## Starting from the chat agent

Agent setup can start a voice agent with the chat agent's business summary, policies, procedures and glossary already filled in (`docs/agent-setup.md`). It's a copy, so the two are changed separately after that.

## Shared answers

A voice agent also uses what the team settled on the Answers page, so nobody has to type the same policy twice. You can switch that off on the agent's Content page. `docs/answers.md` explains how those answers are found and kept up to date.

## Limits

- 10 voice agents and 5 phone numbers per account.
- 20 test minutes per agent each month, and 5 minutes per test call.

New numbers are US only. Teams elsewhere can bring a Twilio number.

## Credits

Every plan includes voice, and each minute on the phone uses one credit from the same credits as chats (`docs/billing.md`). `VoiceCallRecorder` counts a call when it ends. Test calls and calls where nobody speaks are free.

Cartesia can't turn a call away, so when credits run out the live agent itself changes. Every minute, `sweepCallLimits` (`agent/src/voice/limits.ts`) looks for agents whose team just ran out or has credits again:

- **Out of credits:** the agent still picks up, takes messages and puts callers through. It stops answering questions and looking things up. The Agents page says so and links to Billing.
- **Credits again:** the published version comes back.

A call already under way keeps the version it started with. A locked account's agents take messages too, and those messages are saved for when the team comes back.

## Running cost

A call costs about 5¢ a minute: 3.5¢ for the agent and 1.4¢ for a Cartesia number (check both against Cartesia's pricing page). A Twilio number swaps the 1.4¢ for what Twilio charges the team.

This assumes one team in four uses voice, for 500 minutes a month each.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Calls (about 5¢ a minute, check) | ~$300 | ~$3,100 |
| Test calls (at most 20 minutes per agent, one agent per team, check) | ~$10 | ~$90 |
| Server and Postgres | $0 more | $0 more |
| **Added each month** | **~$310** | **~$3,190** |

Plans pay for this: a credit brings in 12 to 20 cents and a minute costs about 5. The 500 minutes in the table are more than Starter's 300 credits, so those teams would be on Growth or buying extra credits.

The Playground asks Claude twice for each question, once for the live version and once for the draft. It shares Preview's limit of 60 answers an hour per account, so it can't cost more than Preview already could. AI training in the inbox adds no model calls.
