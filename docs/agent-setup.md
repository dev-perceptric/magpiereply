# Agent setup

One button sets up a team's agent. Someone types their website address, presses **Set up my agent**, and Magpie reads the business, asks about the few things it couldn't find, and fills in the agent. It's the first thing on Get started, under AI Agent in the dashboard.

## What happens after the button

1. **It connects a new account.** An account with no agent yet gets a website chat and an agent from the address. Magpie stays off in that chat.
2. **It reads the content.** That's the website, files, help centers and Shopify. Past conversations are read only when someone switches that on. A website that's still being read holds the setup up for 20 minutes at most.
3. **It does two things side by side.** It finds answers to what customers ask most (`docs/answers.md`), and it drafts the agent: business summary, tone, policies, procedures, glossary, saved replies, escalation and tests.
4. **It asks.** Questions show up as soon as the answers are in, usually while the drafting is still going. The setup never waits for a reply, and skipping is fine.
5. **It puts the drafts in place.** There's no list to approve. The screen turns into a summary, and each line opens its page.

The setup runs on the server, so people can close the page and come back.

## What it won't do by itself

- **Go live.** Everything lands in the draft. Nothing reaches a customer until a person presses **Go live**, which publishes the draft and turns the channel on in Draft, where a person sends every reply. A channel that's already on keeps its mode. This matters because the drafts come from website text that anyone could have written.
- **Write over a person's work.** It only fills in what's blank or new. Anything that would change what someone wrote, or might clash with it, waits under Drafts to review.
- **Write facts into policies.** Prices, time limits and opening hours stay in the content and the answers. That way a changed page doesn't leave an old number behind in a policy.

## Changes in plain words

On the finished screen, someone can type what should be different, such as "shorter replies". Magpie makes the change in the draft right away, with an **Undo** beside it. Undo takes back the whole change or none of it. If something was edited since, it says so and leaves it alone.

## Phone agent

Where voice is on, **Create phone agent** starts a voice agent from what the chat agent knows: the business summary, policies, procedures and glossary. This copies text, so it costs nothing. The two are separate after that, and changing one doesn't change the other. They keep sharing the answers.

## Limits

- 3 setups a team each month. Each one also uses one of the 5 answer searches. With no searches left, the setup runs without that part.
- A setup that stops before the AI starts gives its place in the month back. That covers a website that can't be opened, for example.
- It stops at the team's monthly spending limit, like all AI drafting.
- A setup whose job is lost, after a restart for example, ends as failed after 30 minutes.

## Running cost

No new servers or paid services. One setup is one draft of the agent plus one answer search, both of which already existed. No real setup has been measured yet, so please check these against Spend after the first few.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Claude tokens, one setup a team each month (about $1.11 each: $0.70 to draft and $0.41 to find answers, check) | ~$56 | ~$555 |
| Claude tokens, if every team uses all 3 | ~$167 | ~$1,665 |
| Server and Postgres storage | $0 more | $0 more |

Most teams set up once, so the real number should fall after their first month. Changes in plain words count as Ask AI requests, which `docs/magpiereply.md` already covers.

## Where the code is

| Part | Place |
|---|---|
| The job | `agent/src/jobs/setup.ts` |
| Start and progress | `agent/src/auto-setup/` |
| What goes in by itself, and undo | `keepNewIn` and `undoSet` in `agent/src/drafting/apply.ts` |
| Phone agent copy | `agent/src/voice/from-chat.ts` |
| The screen | `SetUpAgent.vue` in the dashboard's `aiAgent/components/` |
