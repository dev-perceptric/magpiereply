# 0003: People sign in to connect their AI apps

January 1, 2027. Status: **Built, off by default**. The real claude.ai and Claude Code apps haven't been tried against the live server yet. The live test in `docs/hostinger.md` (Turning on sign-in for AI apps) comes first.

## Context

The agent service has an MCP server at `/mcp`, where a person's own AI app can read and suggest changes to Magpie's training. Until now, the only way in was a team key (`mr_mcp_…`). Each key belongs to one account, so someone with five brands needs five keys. A key also names no person, so it can't safely make anything.

## Decision

**A person signs in once, and their AI app works on every account they administer.** Signing in uses OAuth, the standard where an app sends you to a login page instead of asking for your password. Team keys keep working.

| Question | Choice | Why |
|---|---|---|
| Who runs the sign-in? | The Rails app, with Doorkeeper 6.0.1 | It already holds users, passwords, two-factor login and roles |
| Who checks a token? | Rails, on every call. The agent service asks it with the service key and the person's token | A lost role or a disconnect counts from the next call |
| How do AI apps register? | Client ID Metadata Documents: the app's ID is the web address of its own details | The MCP spec now deprecates the older way, and Doorkeeper has this one built in |
| Which apps can connect? | Hosts in `MCP_CLIENT_HOSTS`, `claude.ai` by default | An app picks its own name, so an open list would let any website show people our consent page |
| Which accounts can it reach? | Every active account the person administers, including later ones. Accounts that require two-factor login are left out while the person has none | One sign-in for everything is the goal, with no more reach than the person's own API token |
| What can it do? | Read the setup, suggest changes, and add accounts, websites and chat widgets | It can't publish, turn on Auto, delete or read customer chats, so a person still decides what customers see |
| What happens to a website it adds? | Magpie reads it, but **Use for Magpie** starts off. A person turns it on under AI Agent → Content | Chat and phone agents answer from a website as soon as it's read and switched on, so adding one would otherwise change what customers hear with nobody in between |
| How long does it last? | A token lasts 1 hour and renews itself until the person disconnects the app or changes their password | A leaked access token stops working within the hour, and people don't have to sign in every day |
| What can a key do? | The same as before, plus `list_accounts` and `list_sources` for its own account | It names no person, so it can't make anything |

AI apps often send a request again when an answer is slow. So `create_account` gives back an account you already manage under that name, and `create_chat_widget` gives back the widget the website already has.

An account name can have up to 200 characters, because the agent service can't connect Magpie to an account with a longer one.

Rails gets all the agent's questions from one address, which has one limit for everything, customer replies included. So the agent holds strangers back before it asks. After 30 failed tokens in a minute from one address, it answers 429 to tokens it hasn't seen work. Connections that worked keep going from that same address, which matters because many people reach us through Claude's few servers. The agent remembers for a minute that Rails refused a token. It never remembers a good answer, so a lost role still counts from the next call.

## What we turned down

- **Dynamic Client Registration**, where any app signs itself up. It's the older way, and it would leave us with a list of apps nobody checked.
- **Running the sign-in in the agent service.** It would need its own copy of logins, two-factor and roles.
- **Letting keys make accounts and widgets.** We couldn't say who did it.
- **Choosing single accounts on the consent page.** People would have to connect again for each new account.
- **File uploads, and connecting Stripe or Linear.** We left these out of this version, so people still do them in the dashboard.
- **Publishing, Auto and the one-button AI setup over MCP.** The first two reach customers, and a setup costs us about $0.70 in tokens for drafting alone (check).

## What it costs us

Signing in adds $0 a month at Beta and at Growth. No tool here calls a model, and the sign-in records fit in the database we have. The accounts people make do cost us. A trial usually stays within about $15 of AI work, and can reach $40 in a calendar month, or $80 if it runs over the end of one. One person can make 10 accounts a day, so a day's accounts can reach $400, or $800 over a month end. While billing is off, each account has only a default limit of $50 a month, which its administrators can raise. The tables are in `docs/magpiereply.md` (Running cost).

It also gives us more to look after: an OAuth server, a library to keep patched, and settings in two services that have to match.

## Known limits

- **Only apps from claude.ai can sign in at first.** Others can use a key, if they accept one, until we add their host.
- **`form_post` isn't supported.** Our consent page can only send the browser to an address, so an app that insists on `form_post` is refused.
- **Signing up in the middle of connecting loses the request.** So does resetting a password. The person has to start again from the AI app.
- **Reusing an old refresh token is refused, but it doesn't end the connection.** Some OAuth servers treat that as a sign of theft and end everything. Ours doesn't, so a person who suspects a leak should disconnect the app.
- **Off can become Draft.** When a team turned Magpie off on a chat widget and an AI app calls `create_chat_widget` for that website, Magpie goes back to Draft. Draft never sends by itself, but the team may see drafts it didn't expect.
- **A flood can hold up new tokens from the same address.** While an address is over its limit, someone who just signed in or whose token just renewed there gets a 429 and has to try again after a minute. A restart of the agent also makes it forget which tokens worked.
- **The limit of 10 accounts a day counts by membership.** It counts accounts made this way in the last 24 hours that the person belongs to. One a colleague made and shared counts too, and one they left doesn't.

## How to switch back

Clear `MAGPIE_MCP_URL` on `web` and `worker`, then set `MCP_OAUTH=off` on `agent-api`. Keys keep working, and accounts and widgets already made stay.
