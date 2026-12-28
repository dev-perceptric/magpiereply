# Billing

MagpieReply Cloud charges teams through Stripe. Every new team gets a 14-day trial of Starter. When the trial ends without a plan, the account locks: customer messages still arrive and are saved, but people can't use the app and bots (Magpie included) stop until an administrator picks a plan.

Billing is on only when `BILLING_STRIPE_SECRET_KEY` is set. Without it, nothing changes: no trial, no plan limits, no Billing page. Self-hosted installs never set it.

## Plans

One fixed price a month, unlimited teammates and every feature. Plans differ only in how much Magpie does. Prices match magpiereply.com/pricing, and yearly is 10% off twelve months.

| Plan | Monthly | Yearly | Credits a month | Magpie's help for staff a month | Most its AI work may cost us a month |
|---|---|---|---|---|---|
| Starter | $49 | $528 | 300 | 300 uses | $40 |
| Growth | $149 | $1,608 | 1,000 | 1,000 uses | $120 |
| Business | $399 | $4,308 | 3,000 | 3,000 uses | $360 |

Nothing is added unless an administrator buys extra credits. Above 3,000 every month is a custom deal: mark the account free in Super Admin (below) and invoice it from Stripe by hand.

### Credits

One credit is one AI conversation or one minute on the phone. Chats and calls share the same credits.

- **AI conversation:** Magpie answered the customer itself (Auto mode). One credit covers everything Magpie answers in that conversation for 7 days, and an answer after that uses another. Website chat keeps one conversation per customer, so without the 7 days a returning customer would count once ever.
- **Phone call:** one credit a minute, rounded up. Test calls and calls where nobody speaks are free.
- **Free:** drafts a teammate sends, messages that only hand the customer to a person, the message that closes a quiet chat, and what Magpie tells a customer after a refund is decided. Magpie's help for staff has its own limit in the table.

The agent service marks its answers with `magpie_answer` in the message's content attributes. `MagpieBillingListener` counts those, `VoiceCallRecorder` counts calls, and both write to `ai_conversation_usages` through `Magpie::Billing::CreditMeter`.

### Extra credits

An administrator of a team with a plan can buy 100 credits for $20 on Settings → Billing, as often as they like. It's one payment, never automatic. Monthly credits are used first. Extra ones carry over, and unused monthly ones don't.

Each paid checkout is one row in `credit_purchases`, unique by its Stripe ID, so a webhook that arrives twice adds the credits once. Refunding a pack in Stripe doesn't take its credits back: lower "Extra credits left" in Super Admin.

### When credits run out

1. Administrators get an email at 80% and at 100% (`Magpie::Billing::UsageNotice`), once each a month. A plan change or new credits start that over.
2. At 100%, Magpie hands new conversations to the team with a note. It keeps answering the ones it started in the last 7 days. The inbox and drafts go on as usual.
3. Voice agents pick up, but only take messages and put callers through (`docs/voice.md`). A call that runs past the last credit is finished at our cost.
4. Credits come back every month, counted from the day the subscription began. Yearly plans get them every month too.

The last column of the table protects us from heavy use that the count misses, like long chats or many drafts. It becomes the team's monthly limit on AI Agent → Spend, plus 12 cents for each extra credit left or used that month. The team can lower it, never raise it.

## How it works

| Piece | Where |
|---|---|
| Plans, prices and Stripe lookup keys | `app/services/magpie/billing/plans.rb` |
| Trial, lock, credits | `app/models/account_billing.rb`, `app/models/concerns/account_billable.rb` |
| Settings → Billing (administrators) | `app/javascript/dashboard/routes/dashboard/settings/billing/`, `Api::V1::Accounts::BillingsController` |
| First subscription | Stripe Checkout (`Magpie::Billing::Checkout`) |
| Extra credits | Stripe Checkout as one payment (`Magpie::Billing::Checkout#credits_url`), added by `CreditPurchaseSyncJob` |
| Plan and yearly/monthly changes | In the app (`Magpie::Billing::SubscriptionChange`), prorated by Stripe |
| Card, invoices, cancel | Stripe's billing portal (`Magpie::Billing::Portal`) |
| Stripe → app | `POST /webhooks/magpie_billing` → `SubscriptionSyncJob`, which reads the subscription fresh from Stripe |
| Limit → Magpie | The app tells Magpie with each conversation it reads (`meta.plan_covers`), and the turn in `agent/src/jobs/turn.ts` hands over |
| AI work, staff uses and voice → Magpie | `SyncAgentPlanJob` sends them when the plan changes or credits run out, and `Magpie::AiAgent` when Magpie is connected (`PUT /internal/accounts/:id/plan`) |
| Lock | `check_billing_lock` in `Api::V1::Accounts::BaseController` answers 402; `AgentBotListener` sends nothing to bots; the dashboard sends administrators to Billing and others to a "trial ended" screen |

Each subscription has one item: the plan.

## Stripe catalog

Make these in the MagpieReply Stripe account, first in test mode, then in live mode. The app finds prices by **lookup key**, so IDs never go in the code or the environment.

| Product | Lookup key | Price |
|---|---|---|
| MagpieReply Starter | `magpiereply_starter_monthly` | $49 a month |
| MagpieReply Starter | `magpiereply_starter_yearly` | $528 a year |
| MagpieReply Growth | `magpiereply_growth_monthly` | $149 a month |
| MagpieReply Growth | `magpiereply_growth_yearly` | $1,608 a year |
| MagpieReply Business | `magpiereply_business_monthly` | $399 a month |
| MagpieReply Business | `magpiereply_business_yearly` | $4,308 a year |
| 100 extra credits | `magpiereply_credits_100` | $20, one time |

Billing portal: turn on payment method updates, invoice history, billing details and cancel at the end of the period. Turn off plan switching there; the app handles it.

Webhook endpoint: `https://app.magpiereply.com/webhooks/magpie_billing` with `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `customer.subscription.created`, `.updated`, `.deleted`, `.paused` and `.resumed`.

## Turning it on

1. Make the catalog, portal settings and webhook endpoint above in the MagpieReply Stripe account.
2. On the server, add to `/docker/magpiereply/.env` and restart `web` and `worker`:
   - `BILLING_STRIPE_SECRET_KEY`: a restricted key with write access to Customers, Checkout Sessions, Subscriptions and Billing portal, and read access to Prices. It must not be the Stripe key the brain uses.
   - `BILLING_STRIPE_WEBHOOK_SECRET`: the endpoint's signing secret (`whsec_...`).
3. Give every existing account its trial: `docker compose exec web bundle exec rails magpiereply:billing:start_trials`. New accounts get theirs on sign-up.
4. In Super Admin → Accounts, open Perceptric's own accounts and tick "Free account".
5. On the website, change the "Can we try it first?" answer in `website/src/pages/company/pricing.mjs` to describe the 14-day trial, rebuild (`node website/src/build.mjs`) and upload the site.
6. Run one Checkout in test mode end to end, then switch the keys to live.

To turn billing off again, remove `BILLING_STRIPE_SECRET_KEY` and restart. Locks and credit limits stop at once. Then run `docker compose exec web bundle exec rails magpiereply:billing:sync_agent_plans` so the agent service drops its limits too. That also turns voice off for everyone outside `VOICE_ACCOUNTS`. The billing records stay for when billing comes back.

## Super Admin

Each account page has a Billing card: state, plan, Stripe status and credits used. A super admin can:

- move the trial's end date,
- change "Extra credits left", for a refund or a gift,
- tick "Free account", which never locks, limits or charges (Perceptric's own accounts, custom deals invoiced by hand, friendly early teams). Its monthly limit on the Spend page still applies, and the team can change it.

## Not built yet

- Emails before the trial ends. The in-app banner counts down for administrators, and Stripe sends its own receipts and failed payment emails once a team subscribes.
- Taxes. Turn on Stripe Tax and `automatic_tax` in Checkout once MagpieReply is registered to collect tax anywhere.

## Running cost

Stripe charges a share of what teams pay and nothing fixed. US cards: 2.9% + $0.30 per payment; Stripe Billing: 0.7% of billing volume (check both on stripe.com/pricing for the MagpieReply account's country). The table assumes teams pay $120 a month on average (check once teams subscribe).

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Billed to teams | ~$6,000 | ~$60,000 |
| Card fees (check) | ~$189 | ~$1,890 |
| Stripe Billing (check) | ~$42 | ~$420 |
| Server, database, Claude tokens | $0 more | $0 more |
| **Billing adds** | **~$231** | **~$2,310** |

A credit costs us about 5 cents, as an AI conversation or as a call minute (our estimate, check against real bills). A team that uses its whole plan would cost about $15, $50 or $150 a month. 100 extra credits sell for $20 and cost about $5, or $12 for unusually long chats. If one team in ten buys 100 a month, that brings in about $100 a month at Beta and $1,000 at Growth, and costs about $25 and $250.
