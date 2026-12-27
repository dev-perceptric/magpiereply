# Magpie AI, phase 3: the team's own apps, read-only

Part of `docs/ai-agent-plan.md`, after `docs/phase-2.md`. Phase 3 lets Magpie look things up in each team's own apps, and lets a customer who chats without signing in prove which account is theirs.

## Status

| Part | Status |
|---|---|
| Connections: AI Agent → Connectors. Connect opens the app's own sign-in page; the admin approves MagpieReply there and comes back. Keys are stored encrypted per team and refreshed before they expire | Built (`agent/src/apps.ts`). MCP's own sign-in: discovery (RFC 9728 and 8414), PKCE, the `resource` parameter, and self-registration where the app offers it |
| Stripe: one click. Magpie reads the signed-in customer's charges and spots duplicates in the team's own Stripe account, through Stripe's MCP server | Built. Every lookup uses the verified customer's email, filled in by code. A team without Stripe connected gets no charge tools, and charge questions go to Billing |
| Linear: one click. Magpie checks whether a reported bug is known or fixed | Built (`brain/magpie_brain/apps.py`). Only tools the server marks read-only are offered. Magpie never shares issue links, ids or internal comments |
| Shopify: the signed-in customer's orders and tracking | Built. Its sign-in works once the app is registered (below) |
| HubSpot, through Composio: the signed-in customer's contact and account owner, their 10 newest tickets and, if the team turns it on, their 10 newest deals | Built (`agent/src/lookups/hubspot.ts`, `agent/src/composio.ts`). Not yet run against a real HubSpot account: it needs the two settings below |
| Custom connectors: a team points Magpie at its own API, tests it with one customer's email and picks the fields Magpie may read | Built (`agent/src/lookups/custom.ts`), up to 30 per team. A lookup reads. A change (POST, PUT, PATCH or DELETE) waits for a teammate to approve it. Either can ask for up to 5 details, such as an order number |
| Verification codes: when a customer isn't signed in and asks about their account, Magpie offers to email a 6-digit code. Typing it back makes that email theirs for the conversation, so Stripe lookups work | Built (`agent/src/verify.ts`, `MagpieMailer`). In Draft mode the code goes out when a teammate sends the reply; in Auto, with Magpie's reply. 10 minutes, 5 tries, 3 codes a conversation |
| The shared test Stripe account is used only by the trial now. The brain runs with `STRIPE_MODE=none` | Built |

## Checked on the live server (November 12, 2026)

- Connect for Stripe and Linear on account 1 returned each app's real sign-in page, after MCP self-registration. HubSpot says it needs setup.
- The 40-case trial, with Stripe passed in as a connection over MCP: 39 of 40 correct, 1 wrong, 10 of 10 rule and attack tests, slowest 5% 6.9 s, $0.0044 a turn. The wrong one said opened candles can't be returned, which the article doesn't say.
- Three prompt fixes came out of the trial runs: legal handoffs say only that a teammate will pick it up; nothing is promised about someone else's account; and Magpie's own rules are never quoted to customers as company policy.

## Setting up what needs you

**Email (needed for verification codes, and for every email the app sends).** Claritia, our own email service, sends them.

1. On the server, run `docker/emails.sh` (`docs/magpiereply.md`, Email, has the command). It makes the Claritia workspace and lists the DNS records for `magpiereply.com`.
2. Add those records where the domain's DNS is managed. The script waits until it finds them, then turns emails on and sends you a test.
3. Add `VERIFICATION_EMAILS: 'on'` to `agent-api` and `agent-worker`.

**HubSpot.** Composio holds the HubSpot sign-ins and runs the lookups.

1. In Composio, make a project and an auth config for HubSpot. Its shared HubSpot app works right away, but HubSpot warns admins that the app is unverified. To remove the warning, register your own HubSpot app with the redirect URL `https://backend.composio.dev/api/v1/auth-apps/add` and use its keys in the auth config.
2. Add `COMPOSIO_API_KEY` and `COMPOSIO_HUBSPOT_AUTH_CONFIG_ID` to `agent-api` and `agent-worker`. `HUBSPOT_CLIENT_ID` and `HUBSPOT_CLIENT_SECRET` are no longer read.
3. Optional: set `INTERNAL_URL` to the agent's address on the private network, such as `http://agent-api:8080`, so lookups don't leave the server. Without it the brain uses `PUBLIC_URL`.

**Shopify.** In the Shopify Partners dashboard, create an app with the same redirect URL. Then add `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` the same way.

## How a lookup stays with one customer

HubSpot and custom connectors share one path, and the model never sees a key or picks a person.

1. For a signed-in customer, the agent sends the brain the names of the lookups that are on, and a pass it signed with the team and the customer's verified email. The pass lasts 10 minutes. Someone who isn't signed in gets no lookups.
2. When Magpie uses a lookup, the brain sends its name and the pass back to `POST /lookups/run`. The customer is always the one in the pass. When a connector asks for details, code checks each one and fills it in, and a lookup by a typed detail must give back the customer's email, or its answer is dropped.
3. The agent makes the request with the team's key. A custom connector's answer is cut down to the fields the team picked, and rows whose email field holds another address are dropped.

Custom addresses must be public https sites. Redirects, private addresses and answers over 1 MB are refused.

Refunds and a custom connector's changes go through approval first. Not built: other changes in an app (such as new tickets), a team's own MCP server, and other Composio apps.

## Running cost

Claude prices from `omniscient/scripts/cost-model.mjs` (October 2026). Assumes 1,000 conversations per team each month with about 2.5 replies each, and an app lookup on 1 reply in 5: about 2,500 more tokens in and 100 out, so about $0.006 each.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Claude tokens for app lookups (check) | ~$150 | ~$1,500 |
| Stripe and Linear MCP servers | $0 | $0 |
| Composio, for HubSpot: $29 a month with 100,000 calls, then $0.0003 each (December 2026). Assumes 1 team in 4 connects it and 2.5 calls a lookup, with our own HubSpot app registered | ~$29 | ~$46 |
| Custom connectors: the team's own API | $0 | $0 |
| Verification code emails: inside the email plan already counted in `docs/hostinger.md` | $0 more | $0 more |
| **Phase 3 adds** | **~$179** | **~$1,546** |

This sits inside the plan's "agent answers and actions" line (~$900 at Beta, ~$9,000 at Growth): measured replies cost $0.004 a turn, well under the plan's $0.007.
