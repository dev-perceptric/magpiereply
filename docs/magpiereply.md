# MagpieReply fork guide

MagpieReply is a fork of Chatwoot's open source core. This page covers what changed from upstream, how to bring in upstream updates, where new work goes, and what it costs to run.

## Upstream

- Source: https://github.com/chatwoot/chatwoot
- Imported at commit `2ecbeb2188f4afcdae6485bab25644f5942003d5` (November 6, 2026).
- The import was copied in as one commit, without Chatwoot's history, so every MagpieReply change shows up as its own commit after it.

## What changed from upstream

| Area | Change |
|---|---|
| Paid code | `enterprise/` and `spec/enterprise/` removed. They're under Chatwoot's commercial license. The app checks for the folder and runs as the community edition without it, the same way Chatwoot's own community build does. |
| CI | Removed workflows that only work in Chatwoot's org (Docker Hub publishing, Linear and Slack syncs, Heroku deploy checks, stale bots), plus `FUNDING.yml` and `CODEOWNERS`. |
| Name | Installation name and brand name default to MagpieReply (`config/installation_config.yml`). English text (`en.json`, `en.yml`) and server fallbacks say MagpieReply. |
| White-label | `replaceInstallationName` now swaps both "MagpieReply" and "Chatwoot" for a customer's own installation name. |
| Logo | New logo, dark logo, thumbnail, every favicon and app icon, the chat launcher bubble and the bot avatar. The mark is a speech-bubble ring in soft black (`#222222`) with one green quarter (`#0b8168`) and a dot in the middle. |
| Color | One deep green, `#0b8168`, sits behind buttons, links and focus rings in light and dark mode (`_next-colors.scss`, `theme/colors.js`), along with emails, the manifest and default widget and portal colors. The `blue` and `teal` scales both hold it: they keep their upstream names, so upstream updates still merge. Grays are neutral, and ruby, amber, iris and violet are tuned to sit beside the green. |
| Font | Text is Hanken Grotesk and titles are Commissioner (`font-display`), both under the SIL Open Font License, in the app, widget, help center and sign-in pages (`shared/assets/fonts/brand.scss`). Inter covers alphabets they don't have, such as Cyrillic. |
| UI style | Calm and light, in the style of parlant.io: a near-white page and sidebar, pill buttons, 10px fields and menu items, 16px cards with a thin 1px ring, and a pale green behind the current menu item. Tokens live in `tailwind.config.js` (`borderRadius`, `shadow-ring`, `shadow-card`) and `_next-colors.scss`. |
| Docker | `docker-compose.production.yaml` builds the MagpieReply image from this repo instead of pulling `chatwoot/chatwoot`. |
| Website | New marketing site in `website/`, in the same look and fonts as the app. |
| Dashboard speed | Only English ships with the dashboard; each other language is its own file, loaded the first time someone uses it (`dashboard/i18n/index.js`). The build writes brotli and gzip copies of every JS and CSS file, and Rails sends the one the browser accepts (`vite.config.ts`). The dashboard's start-up download went from about 20 MB to 1.8 MB. |
| Paid-edition pages | Audit logs, custom roles and SLA stay out of the sidebar and the command bar, since their code is in the paid upstream edition. |
| Empty screens | Every empty screen uses `components-next/EmptyStateLayout.vue`: a line drawing from `components-next/hairline`, a short title, one line of help and, where it fits, the next step. Drawings hold still when someone prefers reduced motion. |
| Motion | One ease-out for the whole app (`transitionTimingFunction` in `tailwind.config.js`), 300ms at most, and only named properties. Avoid `transition-all`; use `transition`, `transition-colors` or the exact property. Buttons press to 97%. |
| Upstream name | Every language's text, the widget's "Powered by", emails, the API docs, empty-state examples and the Year in Review signature say MagpieReply. Links to chatwoot.com and chwt.app point to magpiereply.com, and the per-feature "Learn more" links (`config/feature_help_urls.yml`) are empty, which hides them, until MagpieReply has its own guide. The upstream changelog feed, update check, daily usage report, sign-up testimonials, status links, super admin support chat and Discord link are removed. `db:magpiereply_prepare` runs the same setup as `db:chatwoot_prepare`. Kept on purpose: the `LICENSE` notice (the MIT license requires it) and technical names (`X-Chatwoot-*` headers, `$chatwoot`, `ChatwootApp`, `chatwoot_*` keys), which the SDK and existing installs depend on. The chat snippet now shows `magpieReplySDK`, `magpieReplySettings`, `$magpieReply` and `magpiereply:*` events; the older names still work, so sites that already have the chat keep running. The AI agent answers at `/hooks/magpie/` and still accepts the older address. Phone notifications for the upstream mobile app still go through Chatwoot's relay (`ENABLE_PUSH_RELAY_SERVER`), because that app only accepts them from there. When pulling upstream changes, run the same swap on new text. |

Technical names stay as they are: the `X-Chatwoot-*` headers, the `$chatwoot` widget SDK, `ChatwootApp`, Chatwoot Hub and Chatwoot Cloud config keys. Renaming those would break the mobile apps, the widget SDK and existing installs.

## Pulling in upstream updates

Because the import has no shared history with Chatwoot, bring updates over as patches:

```bash
git remote add upstream https://github.com/chatwoot/chatwoot
```

```bash
git fetch upstream develop
```

```bash
git log --oneline 2ecbeb2188f4afcdae6485bab25644f5942003d5..upstream/develop
```

```bash
git cherry-pick <commit>
```

After each sync:

- Drop any changes under `enterprise/` or `spec/enterprise/` from the picked commits.
- Search new English strings for "Chatwoot" and decide whether they should say MagpieReply.
- Update the commit hash in the Upstream section above to the last upstream commit you brought over.

## Where new work goes

- **AI agent:** build it as its own service, connected through the agent bot hook (`AgentBot` with an outgoing URL). Chatwoot sends each new customer message there, and the agent replies or hands off through the API. This keeps the agent out of the Rails app and makes upstream syncs easier.
- **AI Agent tab:** Magpie has its own main tab, **AI Agent** (`app/javascript/dashboard/routes/dashboard/aiAgent/`), in place of Settings → AI agent. Old `settings/ai-agent` links redirect to it. It has Overview, Content, Data, Guidance, Attributes, Escalation, Procedures, Tests, Channels, Performance and Traces pages, plus a Preview panel (chat or email, with a "What Magpie did" tab) on every page. What a team writes on the Train pages saves as a draft and reaches customers only when an admin publishes it. Channels sets Off, Draft or Auto for each inbox. Only administrators can open the tab. The plan is `docs/superpowers/plans/2026-12-14-ai-agent-tab.md`.
- **AI drafting:** Magpie can draft the Train setup from a team's content, from a plain-words request, or through an MCP server (a standard way to connect AI apps) at `/mcp` on the agent service. Everything lands as a change set that a person keeps, edits or drops. Models come from `BUILDER_MODEL` and `ASK_MODEL` in the brain. The plan is `docs/superpowers/plans/2026-12-20-ai-agent-builder.md`.
- **Sign-in for AI apps:** a person can connect an AI app to `/mcp` by signing in to MagpieReply. The app then works on every account they administer, and it can add accounts, websites and chat widgets. It can't publish, turn on Auto or read customer chats. A website it adds is read, but Magpie answers from it only once a person turns on **Use for Magpie** in Content. Account names made this way can have up to 200 characters. The agent service limits failed tokens by address, so one stranger can't hold up its other calls to Rails. People disconnect apps from their profile settings. Rails runs the sign-in (`config/initializers/doorkeeper.rb`, `app/services/magpie/mcp_*.rb`), and the tools are in `agent/src/mcp/`. It's off until its settings are in place, and `docs/hostinger.md` has them with the order to follow. The reasons and known limits are in `docs/decisions/0003-mcp-sign-in.md`.
- **Answers:** the Answers page (AI Agent, Train) lists what customers ask most, finds what the team's own content says to each question, and asks the team about the few it can't settle. Chat and phone agents both use the answers. How it works and what it costs is in `docs/answers.md`.
- **Channels page:** Administrators connect website chat, email and the rest from **Channels** in the main menu (`app/javascript/dashboard/routes/dashboard/channels/`). Website chat and email have a guided wizard; the others open their form in Settings. Design: `docs/superpowers/specs/2026-12-24-channels-page-design.md`.
- **AI Agent Train area:** The AI Agent tab has grouped navigation (Train, Test, Deploy, Analyze). Train has six pages in place of Behavior: Content, Data, Guidance, Attributes, Escalation and Procedures. All of them save as drafts, and one Publish puts every changed section live. Test adds question sets, which are questions with expected answers graded against the draft. Channels adds an audience for each inbox (everyone, signed-in customers or visitors) and the website install code. The agent bot can now list an account's teams, so a hand-off can name a team. The new model calls add about $329 a month at Beta and $3,290 at Growth in the worst case (the "Monthly bill" section of the plan). The plan is `docs/superpowers/plans/2026-12-15-ai-agent-train.md`.
- **Content imports:** Content has an Import card group that reads Shopify products and Zendesk, Intercom, Notion and Confluence articles into Magpie's knowledge, updated daily. Up to 500 documents per import, one import per kind per team. Setup:
  - Shopify (the import and order lookups; this is the one place its setup is written down) signs in per store with Shopify's own OAuth:
    - Make one Shopify app for every store in the Shopify Dev Dashboard (check the name). Set `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` on `agent-api` and `agent-worker` from it, approve the `read_products` and `read_orders` scopes, and set the allowed redirect URL to `<agent PUBLIC_URL>/connect/callback` (for example `https://agent.magpiereply.com/connect/callback`). It reads through the Admin API version 2026-10 (check).
    - One app installed on many stores needs public distribution, which means Shopify's app review (check). Custom distribution covers one store only (check).
    - Order lookups read the customer's email on an order, which is protected customer data: the app needs Shopify's protected customer data approval for it (check).
    - Privacy webhooks: Shopify won't approve the app without them. The app (Rails) answers all three at `POST /webhooks/shopify`, so set `SHOPIFY_CLIENT_SECRET` from the same Shopify app on `rails` and `sidekiq` too, or every request is refused with a 401. Rails copies the value into its installation settings the first time, so change it in Super Admin after that. Then add this to the app's `shopify.app.toml` and run `shopify app deploy`:

      ```toml
      [webhooks]
      api_version = "2026-10"

      [[webhooks.subscriptions]]
      compliance_topics = ["customers/data_request", "customers/redact", "shop/redact"]
      uri = "https://app.magpiereply.com/webhooks/shopify"
      ```

      What each one does, in the background, for every account that connected the store (`agent.shopify_stores` remembers them after a disconnect):

      | Topic | What happens |
      | --- | --- |
      | `customers/data_request` | Admins get an email with a text file: the customer's contact details, messages and order lookups. Private notes stay out. |
      | `customers/redact` | Magpie's own records of the customer's chats are blanked. The contact and conversations stay, since they're the team's records; admins get an email with a link to delete them. |
      | `shop/redact` | The store's keys, imported products and order lookups are deleted, unless the store was connected again after the request. |

      Customers are matched by email, by phone, and by an email they proved with a code. A failed job (email down, agent restarting) runs again for about a day and a half. The emails need email set up (see Email below).
    - `read_orders` reaches only the last 60 days of orders; older orders need `read_all_orders`, which Shopify approves separately (check).
  - Notion, Intercom and Atlassian (Confluence) sign in through self-registration, so they need no variables. Zendesk reads public help centers and needs none either.
  - Intercom is US region only for now. The Intercom, Notion and Atlassian answer shapes are unconfirmed until a real sign-in.
  - The plan is `docs/superpowers/plans/2026-12-18-content-imports.md`; the design and cost are in `docs/superpowers/specs/2026-12-18-content-imports-design.md`.
- **Changes inside the app:** `prepend_mod_with` already looks for a `Custom::` module when a `custom/` folder exists (`ChatwootApp.extensions`). Only `enterprise/` is on the load path in `config/application.rb`, so add `custom/` there the same way before putting MagpieReply-only overrides in it. That keeps core files close to upstream.

## Email

Claritia, our own email service, sends the emails MagpieReply writes itself: invites, password resets, notifications, exports and Magpie's verification codes. MagpieReply has its own workspace there, so a problem with another product's emails never holds these up. Claritia runs on the same server, so one script sets up everything:

```bash
docker exec magpiereply-web-1 cat docker/emails.sh > emails.sh && bash emails.sh
```

It asks which Claritia account should own the workspace and which address the emails come from. Then it makes the workspace, sender, domain, key and webhook, and lists the DNS records to add. DNS can take a while, so it's fine to stop and run it again later: it picks up where it was. Once the records are found, it saves the key in the app's settings (Super Admin, Email) and sends you a test. `bash emails.sh new-keys` replaces the key and the webhook secret.

- **How it sends:** `ApplicationMailer` hands each email to `ClaritiaDelivery` (`lib/claritia_delivery.rb`) once `CLARITIA_API_KEY` is set. Without a key, the app uses SMTP as before.
- **Emails that don't arrive:** Claritia reports them to `POST /webhooks/claritia`. If someone hasn't confirmed their account yet, the Agents page says their invite didn't arrive, so you can check the address and invite them again.
- **Replies to customers stay on SMTP:** they come from the team's own address and carry the headers that keep a thread together, and Claritia takes neither. Inboxes connected to Gmail, Outlook or their own SMTP server work as they do today. The others, along with chat transcripts, still need `SMTP_ADDRESS`.
- **Room to grow:** the workspace can send 250,000 emails a month, and starts at 1,000 a day for its first weeks.

At $0.16 per 1,000 emails, and about 500 emails a team each month, this comes to about $4 a month at Beta and $40 at Growth. It uses no Claude tokens and no extra server. That volume is an estimate, so it's worth checking against Claritia's numbers after the first month.

## Still to do

- **Voice:** built and part of every plan. It needs `CARTESIA_API_KEY` on the server, and `VOICE_ACCOUNTS` for chosen accounts while billing is off (`docs/voice.md`).
- **Billing:** built but off until the MagpieReply Stripe account's keys are added (`docs/billing.md`).
- **Sign-in for AI apps:** built but off until the Redis counters are fixed and it's turned on and tried for real (`docs/hostinger.md`, Turning on sign-in for AI apps). The website text about it waits for that test.

- **Domain and email:** `https://www.magpiereply.com` and `hello@magpiereply.com` are placeholders in `config/installation_config.yml` and `website/`. The domain is registered, but check that you own it before launch.
- **Other languages:** only English was renamed. The other locale files still say Chatwoot in places.
- **Help links:** some help links still point to Chatwoot's docs (`chwt.app`). They're hidden for custom-branded installs, but MagpieReply needs its own docs to link to.
- **Mobile apps:** the iOS and Android apps are Chatwoot's. They work with this backend but carry Chatwoot's name.
- **Security contact:** `SECURITY.md` still describes Chatwoot's process.

## Running cost

What the fork costs to run before the AI agent ships: the app, Sidekiq, Postgres, Redis and file storage, all as containers on the Hostinger VPS (`docs/hostinger.md`), plus email. Hostinger prices come from its billing catalog (November 2026).

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Server (a fifth of the shared KVM 2 at Beta, its own KVM 8 at Growth) | ~$3 | $49.99 |
| Postgres with pgvector, Redis, file storage (containers on the server) | $0 | $0 |
| Off-site backups (check) | ~$1 | ~$5 |
| The app's own emails (Claritia, see Email above) | ~$4 | ~$40 |
| Claude tokens | $0 | $0 |
| **Monthly total** | **~$8** | **~$95** |

The AI agent adds its own cost when it ships: about $2,071 a month at Beta and $20,650 at Growth, assuming 1,000 conversations per team each month with about 2.5 agent replies each (`docs/ai-agent-plan.md`).

Sessions and Spend save one record of every AI turn, so you can see what happened and what it cost. Records are kept 180 days, then a daily job deletes them. That adds about $1 a month at Beta and about $8 a month at Growth, all of it extra Postgres storage at about $0.25 a GB (check). Turns are about 4 KB each, which comes to about 3 GB at Beta and 30 GB at Growth once 180 days have built up. Claude token spend stays the same, because this adds no model calls. The plan is `docs/superpowers/plans/2026-12-20-ai-agent-sessions.md`.

AI drafting (Agent setup, Draft with AI, Ask AI and Fix this) writes Train changes. A setup puts new ones in the draft itself, and the rest wait for you to review. It reads the team's content, plus past conversations if someone turns that on, and nothing goes live until a person publishes. Ask AI and Draft with AI run in the background while the page waits, so they don't need a new server. If every team used its full monthly allowance (3 setups and 100 requests), it would add this much:

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Claude tokens, drafting in a setup (about $0.70 each, check) | ~$105 | ~$1,050 |
| Claude tokens, Ask AI and Draft with AI (at most about $0.01 a request, check) | ~$50 | ~$500 |
| Voyage embeddings (one short search per Ask AI request, check) | under $1 | under $1 |
| Server and Postgres storage | $0 more | $0 more |
| **Added at full use** | **~$155** | **~$1,550** |

Most teams will usually cost less than this, because they tend to set up in their first month and then make small changes. Each request also counts toward the team's own monthly spending limit, and Spend shows it as "Drafting with AI". AI apps connected with a key cost us nothing in tokens, since the person's own app does the thinking. The plan is `docs/superpowers/plans/2026-12-20-ai-agent-builder.md`.

A setup also runs one answer search, so it comes to about $1.11 in all: about $56 a month at Beta and $555 at Growth if every team sets up once a month (check). `docs/agent-setup.md` explains how it works.

Signing in from an AI app adds nothing to the bill:

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Server and Postgres (small rows: about one for each hour an app is in use, deleted about 30 days after they're replaced) | $0 more | $0 more |
| Claude tokens (no tool here calls a model) | $0 | $0 |
| Paid services (Doorkeeper is free and open source) | $0 | $0 |
| **Added** | **$0** | **$0** |

What people make with it costs what it costs in the dashboard. A website needs the same Voyage embeddings (check). A new account can use Magpie's AI, and one person can make 10 accounts a day this way:

| Claude tokens for new accounts | One account | 10 accounts, made in one day |
|---|---|---|
| Billing on, a trial that uses all its 300 credits (about 5 cents each, `docs/billing.md`, check) | ~$15 | ~$150 |
| Billing on, the most in a calendar month | $40 | $400 |
| Billing on, the most in a trial that runs over the end of a month | $80 | $800 |
| Billing off, the limit each calendar month, for as long as the account is used | $50 | $500 |

- **Why it can pass $15:** drafts a teammate sends use no credits. The trial's real stop is Starter's AI limit of $40 a month, and that starts again on the 1st. A turn that's already under way can go slightly over.
- **Phone calls come on top.** They aren't in the AI limit, but they use the same 300 credits, so they add about $15 at most to a trial (check).
- **Billing off has no firm ceiling.** There's no trial and no credit limit, and $50 is only the default: an administrator of the account can raise it.

Answers adds about $21 a month at Beta and $205 at Growth if every team searches once a month, and at most about $140 and $1,400 if every team uses all five searches (check). The working is in `docs/answers.md`.

Voice agents add about $310 a month at Beta and $3,190 at Growth if one team in four uses 500 minutes a month (check). The working is in `docs/voice.md`.

Content imports add no servers or paid services beyond the embeddings (`docs/superpowers/specs/2026-12-18-content-imports-design.md`):

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Server | $0 more | $0 more |
| Voyage embeddings, first import (about 500 documents of 500 tokens per team, `voyage-3.5` about $0.06 per million tokens, check) | ~$1 once | ~$8 once |
| Voyage embeddings, daily changes (about 1% of a team's imported documents, 5 of 500, edited each day: about 75,000 tokens a team a month, check) | under $1 | ~$2 |
| Brain memory (the brain holds every team's vectors in memory; imports can grow a team to about 2,500 documents, an estimated 30 MB with their text: ~1.5 GB at Beta, ~15 GB at Growth, check) | $0 more if `magpie-brain`'s 1 GB limit is raised to about 2.5 GB on the shared server (check) | check: $0 more if the brain's KVM 8 (32 GB, `docs/hostinger.md`) holds it, otherwise a bigger server |
| Claude tokens | $0 more | $0 more |
| Developer apps (Shopify, Notion, Intercom, Atlassian) | $0 | $0 |
