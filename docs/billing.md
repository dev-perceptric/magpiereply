# Billing

MagpieReply Cloud charges teams through Stripe. Every new team gets a 14-day trial of Starter. When the trial ends without a plan, the account locks: customer messages still arrive and are saved, but people can't use the app and bots (Magpie included) stop until an administrator picks a plan.

Billing is on only when `BILLING_STRIPE_SECRET_KEY` is set. Without it, nothing changes: no trial, no seat limits, no Billing page. Self-hosted installs never set it.

## Plans

Prices match magpiereply.com/pricing. Yearly is 10% off twelve months.

| Plan | Monthly | Yearly | Seats | AI conversations |
|---|---|---|---|---|
| Starter | $49 | $528 | 3 | 300 a month |
| Growth | $149 | $1,608 | 10 | 1,000 a month |
| Extra seat | $15 | $162 | +1 | |
| Extra AI conversation | $0.10 each | $0.10 each | | |

Scale is a custom deal: mark the account free in Super Admin (below) and invoice it from Stripe by hand.

An AI conversation is one where Magpie sent at least one reply itself (Auto mode). Drafts a teammate sends don't count. Each conversation counts once, the first time Magpie replies (`MagpieBillingListener`, `ai_conversation_usages`).

## How it works

| Piece | Where |
|---|---|
| Plans, prices and Stripe lookup keys | `app/services/magpie/billing/plans.rb` |
| Trial, lock, seat limit, usage | `app/models/account_billing.rb`, `app/models/concerns/account_billable.rb` |
| Settings → Billing (administrators) | `app/javascript/dashboard/routes/dashboard/settings/billing/`, `Api::V1::Accounts::BillingsController` |
| First subscription | Stripe Checkout (`Magpie::Billing::Checkout`) |
| Plan, yearly/monthly and extra seat changes | In the app (`Magpie::Billing::SubscriptionChange`), prorated by Stripe |
| Card, invoices, cancel | Stripe's billing portal (`Magpie::Billing::Portal`) |
| Stripe → app | `POST /webhooks/magpie_billing` → `SubscriptionSyncJob`, which reads the subscription fresh from Stripe |
| AI conversations → Stripe | `ReportAiConversationJob` sends a meter event per conversation (the conversation id is the identifier, so Stripe drops repeats) |
| Lock | `check_billing_lock` in `Api::V1::Accounts::BaseController` answers 402; `AgentBotListener` sends nothing to bots; the dashboard sends administrators to Billing and others to a "trial ended" screen |
| Seats | `Account#usage_limits[:agents]`, which the existing agent invite checks already use |

Each subscription has up to three items: the plan (quantity 1), extra seats (quantity) and AI conversations (metered). The AI conversation price is graduated: the plan's included conversations cost $0, then $0.10 each. Yearly plans include twelve months' worth (3,600 or 12,000) per year.

## Stripe catalog

Make these in the MagpieReply Stripe account, first in test mode, then in live mode. The app finds prices by **lookup key**, so IDs never go in the code or the environment.

Meter: event name `magpiereply_ai_conversation`, aggregation **sum**, customer mapping by `stripe_customer_id` in the payload.

| Product | Lookup key | Price |
|---|---|---|
| MagpieReply Starter | `magpiereply_starter_monthly` | $49 a month |
| MagpieReply Starter | `magpiereply_starter_yearly` | $528 a year |
| MagpieReply Growth | `magpiereply_growth_monthly` | $149 a month |
| MagpieReply Growth | `magpiereply_growth_yearly` | $1,608 a year |
| Extra seat | `magpiereply_extra_seat_monthly` | $15 a month, per unit |
| Extra seat | `magpiereply_extra_seat_yearly` | $162 a year, per unit |
| AI conversations (Starter) | `magpiereply_starter_ai_conversations_monthly` | metered on the meter, monthly, graduated: 1 to 300 at $0, then $0.10 |
| AI conversations (Starter) | `magpiereply_starter_ai_conversations_yearly` | metered, yearly, graduated: 1 to 3,600 at $0, then $0.10 |
| AI conversations (Growth) | `magpiereply_growth_ai_conversations_monthly` | metered, monthly, graduated: 1 to 1,000 at $0, then $0.10 |
| AI conversations (Growth) | `magpiereply_growth_ai_conversations_yearly` | metered, yearly, graduated: 1 to 12,000 at $0, then $0.10 |

Billing portal: turn on payment method updates, invoice history, billing details and cancel at the end of the period. Turn off plan switching there; the app handles it, since Stripe's portal can't switch a subscription with several items.

Webhook endpoint: `https://app.magpiereply.com/webhooks/magpie_billing` with `checkout.session.completed` and `customer.subscription.created`, `.updated`, `.deleted`, `.paused` and `.resumed`.

## Turning it on

1. Make the catalog, portal settings and webhook endpoint above in the MagpieReply Stripe account.
2. On the server, add to `/docker/magpiereply/.env` and restart `web` and `worker`:
   - `BILLING_STRIPE_SECRET_KEY`: a restricted key with write access to Customers, Checkout Sessions, Subscriptions, Billing portal and Billing meter events, and read access to Prices. It must not be the Stripe key the brain uses.
   - `BILLING_STRIPE_WEBHOOK_SECRET`: the endpoint's signing secret (`whsec_...`).
3. Give every existing account its trial: `docker compose exec web bundle exec rails magpiereply:billing:start_trials`. New accounts get theirs on sign-up.
4. In Super Admin → Accounts, open Perceptric's own accounts and tick "Free account".
5. On the website, change the "Can we try it first?" answer in `website/src/pages/company/pricing.mjs` to describe the 14-day trial, rebuild (`node website/src/build.mjs`) and upload the site.
6. Run one Checkout in test mode end to end, then switch the keys to live.

To turn billing off again, remove `BILLING_STRIPE_SECRET_KEY` and restart. Locks and seat limits stop at once; the billing records stay for when it comes back.

## Super Admin

Each account page has a Billing card: state, plan, Stripe status, seats and AI conversations used. A super admin can:

- move the trial's end date,
- set a seat limit that overrides the plan (for Scale deals),
- tick "Free account", which never locks or charges (Perceptric's own accounts, Scale deals invoiced by hand, friendly early teams).

## Not built yet

- Emails before the trial ends. The in-app banner counts down for administrators, and Stripe sends its own receipts and failed payment emails once a team subscribes.
- Plan features. Both plans get every Magpie feature today; only seats and AI conversations differ. The pricing page lists app lookups and replay tests under Growth only.
- Taxes. Turn on Stripe Tax and `automatic_tax` in Checkout once MagpieReply is registered to collect tax anywhere.

## Running cost

Stripe charges a share of what teams pay and nothing fixed. US cards: 2.9% + $0.30 per payment; Stripe Billing: 0.7% of billing volume (check both on stripe.com/pricing for the MagpieReply account's country). The table assumes teams pay $99 a month on average.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Billed to teams | ~$4,950 | ~$49,500 |
| Card fees (check) | ~$159 | ~$1,586 |
| Stripe Billing (check) | ~$35 | ~$347 |
| Server, database, Claude tokens | $0 more | $0 more |
| **Billing adds** | **~$193** | **~$1,932** |
