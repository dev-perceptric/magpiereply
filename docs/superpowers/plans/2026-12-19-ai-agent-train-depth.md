# AI Agent Train Depth Plan

**Goal:** Bring each Train page in MagpieReply's AI Agent tab up to the level of detail Fin has. The December 15 plan built the pages. This plan fills them in, starting with Content and the website sync wizard Vincent shared on 2026-12-19.

**Sources:** What Magpie does today was read from the code at commit `2a6bf9d`. What Fin does was read from Intercom's help pages in December 2026 (links at the end). A Fin fact marked "inferred" came from a third-party page or from Intercom pages that disagree with each other.

**Screens:** every screen's layout, labels, icons and empty states are in `docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md`. Each phase below builds the screens named there.

**How to build it:** Each phase below becomes its own task-by-task plan (`superpowers:writing-plans`) before any code is written. Phase 1 comes first because it is what the screenshots show.

---

## Where Magpie stands against Fin

| Area | Fin | Magpie today | Gap |
|---|---|---|---|
| Website sync | Wizard: Connect → Pages (tree of sections) → Target (audience rules by URL) → Review. Up to 4,000 pages a source, 100 sites. Weekly sync. Page list with Live, Excluded and Failed, plus a reason for each failure. Advanced settings: exclude URLs, exclude CSS, JS crawler, sitemap. | One URL field. 50 pages, 5 sites, depth 3, plain HTTP. Read again each night. You see only a page count. | Large |
| Per-item control | Each page, article or file has its own on/off switch, audience and schedule. There are bulk actions. | One "Use for Magpie" switch for each whole source. | Large |
| Files | PDF and DOCX, up to 100 MB, 2,500 a workspace. Re-upload. Audience for each file. | 8 file types, 20 MB, 50 a team. Delete only. | Medium |
| Stores | Shopify with filters for tags, collections and stock. "Other platform" option. | Shopify products only, no filters. | Medium |
| Other imports | Zendesk, Confluence, Guru, Notion, Salesforce, Box, Document360, Freshdesk, S3, custom API. Sync or import mode. | Zendesk, Intercom, Notion, Confluence. | Medium |
| Snippets and suggestions | Snippets have an audience, a schedule and Fin/Copilot switches. Suggestions from solved chats wait in a review queue with bulk approve. | Snippets have only a title and body. Gaps can be added as snippets one at a time. | Medium |
| Guidance | 100 items, 2,500 characters each. Each item has an audience, channel and office-hours schedule. Order matters. A writing check. Usage stats for each item. | 40 items, 1,000 characters each. On/off only. | Medium |
| Attributes | 250 values. Choice of when to detect (handoff, close). Dependent attributes. Preview. Stats for each value. | 12 values, 10 attributes, detected every turn. | Medium |
| Escalation | Conditions on audience, channel, attributes, user and company data, and email domain. Actions: hand over or ask a teammate. Built-in rules for loops and anger. | Conditions on attributes, customer data and channel. Hand off or stay silent. Hand off after 2 answers in Auto. | Small |
| Data connectors | Custom API builder with typed inputs, auth, field picking, a test call, and a security check. Templates. | Stripe, Linear and Shopify lookups. HubSpot sign-in only. Read-only. | Large |
| Procedures | Wait for reply, update attribute, sub-procedure, ticket, webhook wait, code steps. AI drafting from your SOP. Versions. | Instruction, tool, condition, hand off, end. No drafting. No versions. | Medium |
| Skills | Closed beta: triggers with 10+ examples, tools, instructions. | Not built. | Large |
| Test | Preview, batch tests, procedure simulations, evals with an AI customer. | Try panel, question sets, replay tests. | Medium |
| Goals | No Fin Train page found. Goals live in Fin's Sales agent. | Not built. | Skip for now |

Fin's Copilot switches have nowhere to go until Magpie has a Copilot (Phase 5 of `docs/ai-agent-plan.md`). Every new on/off switch in this plan is stored as `use_for_magpie` today, and a `use_for_copilot` column is added later.

---

## Phase 0: Shell and shared parts (spec sections 1, 2, 10, 12)

Built first because every later page uses these parts.

- **Sidebar:** Train, Test, Deploy and Analyze become groups that fold open and closed. Train's children have no icons. The active child gets a blue start bar. A version chip sits at the top. A "Continue setup 2/5" card is pinned at the bottom.
- **Page header** (`AgentPageHeader.vue`): a collapse button, Learn, Preview, and the page's main button. An intro banner per page that can be closed.
- **Preview panel:** rename Try Magpie to Preview. Add a Chat or Email switch, a "Testing as" menu that includes audiences, and a "What Magpie did" tab that shows a timeline. Use Fin's empty state.
- **Usage columns:** `ItemStats.vue` (Used, Solved, Handed off) on guidance, rules and procedures. The other shared editor parts (`ItemEditorHeader.vue`, `UnsavedBar.vue`, `ScopePills.vue`) move to Phase 4, where items first get audience, channel and schedule settings.
- **Get started** page with the 5 setup steps.
- **Deploy** pages for each channel type, with the three-stage flow (When a customer writes → Magpie answers → When Magpie can't solve it). These replace the Channels page.
- **Version history:** each Publish saves a note and the changed sections to `agent.releases`, with "Roll back". (This moves up from Phase 6.)
- **Stats behind ItemStats:** the brain reports which guidelines it followed on each turn, and the agent records those along with rules, procedures and sources. Counts are worked out when the page asks, over 28 days.
- **Task plan:** `docs/superpowers/plans/2026-12-19-phase-0-shell.md`.

## Phase 1: Website sync wizard

Rebuild "Add a website" as a four-step side sheet that matches Fin's screens.

### What the admin sees

1. **Connect.** "Main website link" with a hint and "See tips". Magpie checks the address and runs a quick discovery: it reads the sitemap, falling back to a shallow crawl of links, for up to 30 seconds.
2. **Pages.** The title is filled in from the site's `<title>` and can be edited. A tree of what was found, grouped by URL path (`/blog`, `/pricing`, `/platform` › `/ai-visibility`), with a checkbox for each folder and each page, and a page count for each folder. Ticking a folder takes in everything under it, including pages found later. "Advanced settings" opens:
   - Extra URLs to add.
   - URLs to leave out (glob patterns such as `/blog/tag/*`).
   - CSS to leave out (menus, headers, footers and cookie bars are already removed).
   - Page reader: **Fast** (plain HTTP), **Auto** (the default: Fast, then a browser for pages that come back nearly empty) or **Full browser**.
   - Respect robots.txt (on by default; Fin's default is off).
   - Ignore query strings (on by default).
3. **Target.**
   - Who can get answers from it: Everyone, Signed-in customers or Visitors. These are the same audiences the Channels page already uses.
   - Up to 10 URL rules, each "starts with / contains / ends with → audience".
   - A "Use for Magpie" switch.
4. **Review.** Source and name, how often to sync (Every day, Every week as the default, or Only when I click Sync), page count and audience. Then the **Sync website** button.

After syncing, the source row shows live progress ("Found 212 · Read 140"), updated every 15 seconds. Clicking the row opens the **page list**:

- Every page with its title, URL, status (**Reading, Live, Left out, Failed**), the reason it failed (blocked, timed out, no text, duplicate, error code) and when it was last read.
- Each page has its own Use for Magpie switch and audience, and a "Read again" button.
- Bulk actions: turn on, turn off, set audience.
- Filters by status and folder, plus search.
- "Edit pages" reopens the wizard on the Pages step.

### Limits

| Item | Today | New |
|---|---|---|
| Pages for each website | 50 | 500 (Fin: 4,000; raise once brain memory is measured) |
| Websites for each team | 5 | 20 |
| Crawl depth | 3 | No depth limit. The page cap and the ticked folders set the bounds. |
| Sync | Every night | Daily, weekly (default) or manual |
| Pause | None | After 90 days, weekly sync pauses for a site none of whose pages was used in an answer in the last 90 days. Fin does the same. "Sync now" still works. |

### How it works

- **Reader (`brain/magpie_reader/web.py`):** add `discover_site(url)`, which returns URLs and titles from `sitemap.xml` (and sitemap indexes), with a shallow BFS fallback. Add `crawl_pages(urls, options)`, which reads a given list of URLs and returns a result for each URL, including the reason a page failed. Add a browser path through Crawl4AI's Playwright strategy for Auto and Full. Keep `check_public_url` on every URL, redirects included.
- **Agent:**
  - New migration `015_website_pages.sql`:
    - `knowledge_sources` gains `title`, `sync_every` (`day`/`week`/`manual`), `options jsonb` (folders, extra URLs, excludes, CSS, reader mode, robots, query strings), `audience`, `audience_rules jsonb`, `paused_at` and `last_used_at`.
    - `knowledge_documents` gains `status`, `error`, `use_for_magpie`, `audience`, `read_at` and `content_hash`.
  - `jobs/read-source.ts` stops replacing all of a source's pages on each read. It updates each page in place, so a page's switch and audience survive a re-sync. A page gone from the site is hidden at the next sync and deleted after two missed syncs. If more than half the pages vanish at once, the change waits for the next sync to confirm (Fin does this too).
  - New internal routes: `POST /sources/discover`, `GET /sources/:id/pages` (paged), `PATCH /sources/:id/pages` (bulk), `POST /sources/:id/pages/:pageId/read`.
  - `sync-knowledge.ts` sends only pages that are on, each tagged with its audience.
- **Brain:** knowledge pieces carry an `audience`. The search drops pieces the current customer can't see, using the audience the Channels page already works out (signed in or visitor).
- **Rails:** add the new routes to `Api::V1::Accounts::AiAgents::SourcesController` as thin proxies.
- **Vue:**
  - `WebsiteWizard.vue` (side sheet with four tabs and Previous and Next).
  - `PageTree.vue`.
  - `SyncAdvanced.vue`.
  - `AudienceRules.vue`.
  - `SourcePages.vue` (the page list).
  - Strings go in `aiAgent.json`.

### Tests that matter

- A re-sync keeps the on/off switch and audience on pages that are still there.
- A visitor never gets a piece that only signed-in customers may see. This is checked in the brain search and in the Try panel.
- A redirect to a private IP is refused.
- A sitemap with 10,000 URLs stops at the cap and says so.
- The rule that more than half the pages vanishing waits for a second sync.

---

## Phase 2: Per-item control for all content

The same controls as the website page list, applied to every kind of content.

- **Content statuses:** Live, Off, Reading, Failed, and **To review**. "To review" holds new pages or imported items when the source's "Review new items first" box is ticked. This matches the "0 Live · 2 to review" shown on Fin's Content page.
- Each item has its own Use for Magpie switch and audience in all sources, imports included. There are bulk actions across the main sources table.
- **Schedule:** a start date, or a start and end date, for snippets and items. The nightly job switches them on and off.
- **Snippets:** audience, schedule, simple formatting (bold, lists, links), and 500 a team.
- **Files:**
  - Re-upload to replace a file.
  - Audience for each file.
  - 50 MB a file and 500 files a team (Fin: 100 MB and 2,500; check brain memory first).
  - Upload many at once, with one progress list.
- **Suggestions from solved chats** (`ai-agent-plan.md` line 55): when a teammate's reply closes a conversation, Haiku drafts a snippet from it. Drafts wait under Recommendations with preview, edit, approve, reject and bulk approve. This replaces the current gap-only list.

## Phase 3: Stores and more imports

- **Shopify:**
  - At connect time, filter by tags, collections and product type.
  - After connecting, filters for "in stock only" and "active only".
  - Store pages and policies are imported along with products.
  - A manual Re-sync button.
  - With several stores, the store domain is used as an audience.
- **Other platform:** a product feed URL (Google Merchant XML or CSV) or a CSV upload. This covers WooCommerce, BigCommerce and the rest without a separate app for each.
- **New imports,** in order of value:
  1. Freshdesk (public help center, no sign-in, same pattern as Zendesk).
  2. Document360 (API key).
  3. Guru (user token).
  4. Google Docs and Drive (Google sign-in already exists for email).
  5. GitHub (Markdown docs in a repo, through a public repo or the GitHub app).
  6. Custom API (a JSON endpoint plus a mapping for title, body and URL).

  Each one gets the per-item controls from Phase 2.
- **Sync or import mode** for Notion and Confluence. Sync stays read-only and refreshes. Import turns items into snippets you can edit.

## Phase 4: Guidance, Attributes and Escalation depth

- First build the shared editor parts from spec §1.4: `ItemEditorHeader.vue`, `UnsavedBar.vue` and `ScopePills.vue`.

- **Guidance:**
  - Raise limits to 100 items and 2,500 characters each.
  - Each item gets an audience, channels (Chat, Email, All) and a schedule (Any time, During office hours, Outside office hours). This uses the inbox's business hours that Chatwoot already stores.
  - Drag to order, because Magpie reads items top to bottom.
  - A **Check writing** button: Haiku points out vague, repeated or conflicting items and things Magpie can't do.
  - Usage for each item: times applied, plus resolved and handed-off share. This needs the brain to report which guidance it used on each turn.
- **Attributes:**
  - 50 values each, with CSV paste.
  - "When to detect": every message (needed by escalation rules), at handoff, or at close.
  - Dependent attributes ("detect Refund reason only when Issue type is Refund").
  - A preview box to test a sample message.
  - Counts for each value, plus the resolved and handed-off share.
- **Escalation:**
  - New conditions: audience, email domain, and company fields.
  - A new action, **Ask a teammate first**: Magpie posts a private note and waits up to a set time for a teammate's go-ahead. When time runs out, it either goes on or hands off.
  - Built-in rules shown as editable switches: "customer asks for a person", "customer repeats themselves 3 times" and "customer is angry".
  - The handoff reason is recorded for reports.

## Phase 5: Data connectors

- **Custom API connector builder,** four steps:
  1. **API:** name, description, typed inputs (text, number, decimal, yes/no), each filled by "Magpie asks", a contact field or a fixed value. HTTPS URL and method. Encrypted token and headers. A test call.
  2. **Data:** pick which response fields Magpie sees, rename them, and map them to contact fields.
  3. **Use:** whether Magpie may call it directly or only inside a procedure, and its audience.
  4. **Security:** require a verified customer, then a security check, then Set live.

  Limits: 3 s to connect, 30 s for a response, 5 MB response, logs kept 14 days.
- **Templates:** Chargebee, Paddle, WooCommerce, BigCommerce and Statuspage, built on the same builder.
- Finish the **HubSpot** lookups.
- Write actions (refund, cancel) run only inside procedures, after the customer confirms. This is the start of Phase 4 in `ai-agent-plan.md`.

## Phase 6: Procedures depth

- **New steps:**
  - Wait for reply (5 minutes to 7 days, with a "no reply" branch).
  - Read or update an attribute.
  - Run a sub-procedure.
  - Call a custom connector.
  - Create a ticket (a Chatwoot conversation with a label).
- "When to use" gets lists of when and when not to use it.
- Magpie can switch to another procedure when the customer changes topic.
- **Draft with AI:** paste your SOP (5,000 characters) or pick a template (SaaS, Ecommerce, Fintech). Sonnet writes the steps, then the admin chooses Keep, Clear or Try again.
- Version history comes from Phase 0. Procedures also show it in their editor header.
- Audience for each procedure.

## Phase 7: Skills and simulations

- **Skills:** triggers (at least 10 example customer messages, with use and don't-use examples), tools (connectors, attributes, handoff, procedures), and free-text instructions. Testing is through simulations.
- **Simulations:** an AI customer (Haiku) plays a scenario against the draft, with mock connector answers. The success checks are the reply, attribute values, a connector being called, and the outcome. Results show Pass or Fail with the reason, and "Run all" runs every scenario. Capped at 200 runs a team a month.
- Goals stay out until there is a Sales agent.

---

## Monthly bill

Prices marked "check" were not confirmed on the vendor's own page.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Reader with a headless browser (Phase 1, Auto and Full modes): about 1 GB more memory while a crawl runs | $0 more if it fits on the shared VPS (check) | Part of the KVM 8 already planned (check) |
| Voyage embeddings, first sync (500 pages × 3 sites × 800 tokens a team ≈ 1.2M tokens at about $0.06 per million, check) | ~$4 once | ~$36 once |
| Voyage embeddings, weekly changes (about 5% of pages) | under $1 | ~$4 |
| Brain memory: up to about 1,500 more pages a team, roughly 25 MB with text (check) | ~1.3 GB more: raise `magpie-brain` to about 3 GB (check) | ~12 GB more: fits on the KVM 8's 32 GB (check) |
| Haiku: suggestions from solved chats (about 300 a team a month, ~2,000 tokens each) | ~$4 (check) | ~$40 (check) |
| Haiku: guidance check and attribute preview (admin clicks, small) | under $1 | ~$3 |
| Sonnet: procedure drafting (about 10 a team a month, ~6,000 tokens each) | ~$3 (check) | ~$30 (check) |
| Haiku and Sonnet: simulations (cap of 200 runs a team a month, ~10,000 tokens each, mostly Sonnet) | ~$20 at full use (check) | ~$200 at full use (check) |
| Custom connector calls | $0 (the team's own APIs) | $0 |
| Developer apps (Freshdesk, Document360, Guru, Google, GitHub) | $0 | $0 |
| Phase 0 usage rows and version history rows (Postgres on the existing server) | $0 more | $0 more |
| **Total** | **about $30 a month plus ~$4 once** | **about $280 a month plus ~$36 once**, most of it simulations |

## Open questions for Vincent

1. Page cap for each website: 500 to start, or go straight to Fin's 4,000? (4,000 needs the brain to store vectors on disk instead of in memory.)
2. Robots.txt: keep "respect" on by default, or match Fin's default of off?
3. Order: the plan does the shell (Phase 0), then Content, Guidance, Data, Procedures and Skills. Change it if Data connectors matter more for current customers.

## Fin sources

- Website sync: https://www.intercom.com/help/en/articles/9357945-sync-and-manage-websites
- Documents: https://fin.ai/help/en/articles/13975760-upload-and-manage-documents
- Content types: https://fin.ai/help/en/articles/13975810-content-types-and-when-to-use-them
- Snippets: https://www.intercom.com/help/en/articles/8074407-create-and-manage-snippets
- External sources: https://fin.ai/help/en/articles/13976234-sync-or-import-internal-articles-from-external-sources
- Shopify: https://www.intercom.com/help/en/articles/14420740-set-up-fin-for-ecommerce-on-a-shopify-store
- Other stores: https://www.intercom.com/help/en/articles/15943695-set-up-fin-for-ecommerce-on-any-ecommerce-platform
- Data connectors: https://www.intercom.com/help/en/articles/9916497-how-to-set-up-data-connectors-for-fin
- Guidance: https://www.intercom.com/help/en/articles/10210126-provide-fin-ai-agent-with-specific-guidance
- Attributes: https://www.intercom.com/help/en/articles/11680403
- Escalation: https://www.intercom.com/help/en/articles/12396892-manage-fin-ai-agent-s-escalation-guidance-and-rules
- Procedures: https://intercom.com/help/en/articles/13449439-building-fin-procedures
- Skills: https://www.intercom.com/help/en/articles/16498277-getting-started-with-fin-skills
- Testing: https://www.intercom.com/help/en/articles/14077180-evals-vs-simulations-vs-batch-tests-vs-previews
