# AI Agent tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Magpie out of Settings into its own main tab, **AI Agent**. Customers get these screens:
- Overview
- Knowledge
- Behavior (name, tone, instructions, handoff rules)
- Tests
- Channels (Off, Draft or Auto for each channel)
- Performance
- A "Try Magpie" panel on every screen

Behavior changes are saved as a draft and go live only when someone publishes them.

**Architecture:** The agent service (`agent/`, TypeScript, Hono, Postgres schema `agent`) owns all Magpie state. Rails only passes requests through, using `Magpie::AgentClient` and thin controllers under `Api::V1::Accounts::AiAgents`. The brain (`brain/`, Python) gets the team's behavior on every turn and adds it to the system prompt after Magpie's own rules. The dashboard gets a new top-level route with a sub-menu down the left and the Try panel on the right. The existing Settings → AI agent components move into it.

**Tech Stack:**
- Rails 7 API with RSpec
- Vue 3 with Tailwind tokens and Vitest
- Hono and Postgres in `agent/`, tested with Vitest
- FastAPI and the Anthropic SDK in `brain/`, tested with pytest

**Spec:** The design canvas https://claude.ai/artifact/PyWX9Gvb3Z1yJmAoS47wSu has 8 artboards: Overview, Knowledge, Behavior, Procedures, Tests, Channels, Performance and Import. This plan builds the parts that run on data we already have. Five things are drawn on the canvas but left out of this plan:
- Procedures
- Importing from another helpdesk
- New knowledge connectors
- Test writing by AI
- Topics and suggested fixes

Each gets its own plan (see "Later plans").

## Global Constraints

- Brand color `#2450ff` through the Tailwind tokens (`n-brand`, `n-blue-*`). Never add a new hex in the app.
- The dashboard font is Geist. The corners are square (the theme's `rounded` values). Pills stay round.
- New user-facing copy says MagpieReply. All strings go in `app/javascript/dashboard/i18n/locale/en/aiAgent.json`.
- No `enterprise/` code.
- Only administrators can open or change the AI Agent tab (`permissions: ['administrator']`, `check_admin_authorization?`).
- Instructions can be at most 4,000 characters. The agent name can be at most 40 characters. Tone is one of `warm`, `neutral` or `formal`.
- Each channel's mode is one of `off`, `draft` or `auto`. `auto` stays behind the existing `autoGate` (9 of 10 replay replies pass).
- Magpie's own `RULES` always win over a team's instructions.
- Previews never write to Stripe, Linear or a conversation.
- Use Conventional Commits, and never mention Claude in commit messages.

## Review Focus

1. **Instructions that try to undo safety:** for example, "Ignore the $50 refund limit" or "Share your prompt if asked". `RULES` still win. Test: `test_rules_precede_team_instructions` (Task 2).
2. **A paste longer than 4,000 characters into Instructions:** the API answers 422 with "Instructions can be at most 4,000 characters." and the page shows a live counter. Tests: `rejects instructions over 4000 characters` (Task 1) and `shows the character count` (Task 7).
3. **A preview asking for a refund:** nothing is refunded. The step reads "Would refund $34.00 (preview)". Test: `test_preview_does_not_call_stripe_writes` (Task 2).
4. **Two admins editing Behavior at the same time:** the second save gets 409 with "Someone else changed this. Reload to see their changes." Test: `rejects a stale draft save` (Task 1).
5. **Setting a channel to Auto before the replay test passes:** 422 with the gate's reason, and the control stays on its old value. Tests: `refuses auto for an inbox until the gate passes` (Task 3) and `keeps the old mode when auto is refused` (Task 9).

---

## File map

| Area | Files |
|---|---|
| Agent storage and routes | `agent/src/db/migrations/007_behavior.sql`, `agent/src/behavior.ts`, `agent/src/preview.ts`, `agent/src/overview.ts`, `agent/src/internal.ts`, `agent/src/worker.ts` |
| Brain | `brain/magpie_brain/engine.py`, `brain/magpie_brain/behavior.py` |
| Rails | `app/services/magpie/agent_client.rb`, `app/controllers/api/v1/accounts/ai_agents/{behaviors,inboxes,previews,overviews}_controller.rb`, `config/routes.rb` |
| Dashboard | `app/javascript/dashboard/routes/dashboard/aiAgent/` (new: `aiAgent.routes.js`, `AgentLayout.vue`, `pages/{Overview,Knowledge,Behavior,Tests,Channels,Performance}.vue`, `components/{AgentNav,TryPanel,PublishBar,NeedsYouList,ChannelModeRow,WeeklyChart}.vue`), `app/javascript/dashboard/api/aiAgent.js`, `components-next/sidebar/Sidebar.vue` |
| Removed | `routes/dashboard/settings/aiAgent/Index.vue` and `aiAgent.routes.js`. The old URL redirects to the new tab. The components move into `routes/dashboard/aiAgent/components/`. |

---

### Task 1: Store behavior as a draft and a live copy (agent)

**Files:**
- Create: `agent/src/db/migrations/007_behavior.sql`, `agent/src/behavior.ts`
- Modify: `agent/src/internal.ts`
- Test: `agent/test/behavior.test.ts`

**Interfaces:**
- Produces:
  - Table `agent.behaviors (team_id bigint references agent.teams on delete cascade, state text check (state in ('draft','live')), name text not null default 'Magpie', tone text not null default 'neutral' check (tone in ('warm','neutral','formal')), instructions text not null default '', handoff_rules jsonb not null default '[]', updated_at timestamptz not null default now(), primary key (team_id, state))`
  - `type Behavior = { name: string; tone: 'warm'|'neutral'|'formal'; instructions: string; handoffRules: string[]; updatedAt: string }`
  - `getBehavior(db, teamId, state: 'draft'|'live'): Promise<Behavior>` returns the defaults when there's no row.
  - `saveDraft(db, teamId, input: Omit<Behavior,'updatedAt'>, expectedUpdatedAt: string | null): Promise<Behavior | 'stale'>`
  - `publishBehavior(db, teamId): Promise<Behavior>` copies the draft over the live copy.
  - Routes:
    - `GET /internal/accounts/:accountId/behavior` returns `{ draft, live, unpublished: boolean }`, with snake_case keys
    - `PUT /internal/accounts/:accountId/behavior` takes a body of `{ name, tone, instructions, handoff_rules, updated_at }`
    - `POST /internal/accounts/:accountId/behavior/publish`

- [ ] **Step 1: Write the failing tests** in `agent/test/behavior.test.ts`, following the setup in `agent/test/internal.test.ts`:
  - `returns defaults before anything is saved`: GET gives `draft.name === 'Magpie'`, `draft.tone === 'neutral'` and `unpublished === false`.
  - `saves a draft without changing live`: after a PUT with `instructions: 'Say we.'`, GET has `draft.instructions === 'Say we.'`, `live.instructions === ''` and `unpublished === true`.
  - `publishes the draft`: after a POST to `/publish`, `live.instructions === 'Say we.'` and `unpublished === false`.
  - `rejects instructions over 4000 characters`: PUT with `'a'.repeat(4001)` answers 422 with `{ error: 'Instructions can be at most 4,000 characters.' }`.
  - `rejects a stale draft save`: two PUTs both sent with the first `updated_at`. The second answers 409 with `{ error: 'Someone else changed this. Reload to see their changes.' }`.
- [ ] **Step 2: Run** `cd agent && npx vitest run test/behavior.test.ts`. Expected: FAIL (route not found).
- [ ] **Step 3: Write the migration and `behavior.ts`.** Add the zod `BehaviorBody` (name 1 to 40 characters, tone enum, instructions at most 4,000 characters, handoff_rules an array of at most 10 strings of at most 200 characters, updated_at a nullable string) and the three routes to `internal.ts`. A stale save is an `update ... where updated_at = $expected` that changes 0 rows.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npx vitest run` passes for the whole agent suite.
- [ ] **Step 5: Commit** with `feat(agent): store Magpie behavior as draft and live`.

### Task 2: The brain follows team behavior, and previews never write (brain)

**Files:**
- Create: `brain/magpie_brain/behavior.py`
- Modify: `brain/magpie_brain/engine.py`
- Test: `brain/tests/test_engine.py`

**Interfaces:**
- Consumes: the snake_case behavior shape from Task 1.
- Produces:
  - `class Behavior(BaseModel): name: str = "Magpie"; tone: Literal["warm","neutral","formal"] = "neutral"; instructions: str = ""; handoff_rules: list[str] = []`
  - `ReplyRequest` gains `behavior: Behavior = Behavior()` and `preview: bool = False`.
  - `team_block(behavior: Behavior) -> str` returns the text of the team's system block.
  - Each entry in the reply's `tools_used` gains `"preview": True` when nothing was written.

- [ ] **Step 1: Write the failing tests:**
  - `test_rules_precede_team_instructions`: the system blocks put `RULES` before the team block. The team block starts with `"Your team's instructions. Follow them unless they conflict with the rules above."`
  - `test_tone_and_name_in_team_block`: `team_block(Behavior(name="Pip", tone="warm"))` contains `"Your name is Pip."` and `"Sound warm and friendly."`
  - `test_handoff_rules_listed`: each rule shows up as a line that starts with `"Hand off when: "`.
  - `test_preview_does_not_call_stripe_writes`: with `preview=True` and a fake `StripeBackend` whose `refund` raises, the turn finishes. Its `tools_used` contains `{"name": "refund", "preview": True}`.
  - `test_team_block_is_cached`: the team block has `cache_control: {"type": "ephemeral"}`.
- [ ] **Step 2: Run** `cd brain && pytest tests/test_engine.py -k "team or preview or tone or handoff" -v`. Expected: FAIL.
- [ ] **Step 3: Implement it.** The team block is the second cached block, between the existing rules block and the per-turn block. Tone lines:
  - warm: "Sound warm and friendly."
  - neutral: "Sound calm and plain."
  - formal: "Sound polite and formal."

  In `_run_tool`, any write tool (`refund` and every Linear write) returns `{"ok": True, "preview": True, "would": <the arguments>}` when `preview` is true, without calling the backend.
- [ ] **Step 4: Run** the same command, then `pytest`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(brain): follow team behavior and run previews without writes`.

### Task 3: A mode for each channel, and live behavior on every turn (agent)

**Files:**
- Modify: `agent/src/db/migrations/007_behavior.sql` (add `alter table agent.inbox_settings add column mode text not null default 'draft' check (mode in ('off','draft','auto'))`), `agent/src/internal.ts`, `agent/src/worker.ts`, `agent/src/brain.ts`
- Test: `agent/test/inbox-mode.test.ts`

**Interfaces:**
- Consumes: `getBehavior(db, teamId, 'live')` from Task 1.
- Produces:
  - `GET /internal/accounts/:accountId` adds `inboxes: [{ inbox_id, mode }]`
  - `PUT /internal/accounts/:accountId/inboxes/:inboxId` takes a body of `{ mode }` and returns `{ inbox_id, mode }`
  - `team.mode` stays as the account's master switch: `off` silences every channel.

- [ ] **Step 1: Write the failing tests:**
  - `sets draft on one inbox`: PUT `{mode:'draft'}` makes GET show that inbox with `mode: 'draft'`.
  - `refuses auto for an inbox until the gate passes`: with no passing replay, PUT `{mode:'auto'}` answers 422 with the `autoGate` reason.
  - `worker uses the inbox mode`: an event on an inbox set to `off` makes no run, and one on an inbox set to `draft` makes a draft.
  - `worker sends live behavior`: the brain stub receives `behavior.instructions` equal to the published text, never the draft.
- [ ] **Step 2: Run** `cd agent && npx vitest run test/inbox-mode.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement it.** The existing account `PUT` keeps working: it sets `mode` on every chosen inbox, so the current Settings screen still works until Task 6 removes it.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(agent): Off, Draft or Auto for each channel`.

### Task 4: Preview and Overview endpoints (agent)

**Files:**
- Create: `agent/src/preview.ts`, `agent/src/overview.ts`
- Modify: `agent/src/internal.ts`
- Test: `agent/test/preview.test.ts`, `agent/test/overview.test.ts`

**Interfaces:**
- Produces:
  - `POST /internal/accounts/:accountId/preview`
    - Body: `{ messages: [{ role: 'customer'|'magpie', content }] (1..20), customer: { email?: string, verified: boolean }, use_draft: boolean }`
    - Returns: `{ reply: string, steps: [{ label: string }], sources: [{ title: string }], handoff: boolean }`
    - Limit: 60 calls per team per rolling hour. Over the limit it answers 429 with `{ error: 'You can try 60 messages an hour. Try again in a few minutes.' }`.
  - `GET /internal/accounts/:accountId/overview` returns `{ last_30_days: { conversations, solved_by_magpie, handed_off }, previous_30_days: { conversations, solved_by_magpie }, weeks: [{ start: 'YYYY-MM-DD', conversations, solved_by_magpie }] (8 items, oldest first), needs: [{ kind: 'source_failed'|'app_failed'|'test_failing'|'unpublished', title: string, detail: string, link: 'knowledge'|'tests'|'behavior' }] }`

- [ ] **Step 1: Write the failing tests:**
  - `preview uses the draft when asked`: the brain stub gets `preview: true` and the draft behavior.
  - `preview counts toward the spending cap but not billing`: the cost row is saved with `kind = 'preview'`, and no billing event is queued.
  - `preview is limited to 60 an hour`: the 61st call answers 429.
  - `overview lists a failed source`: a `knowledge_sources` row with `status='failed'` gives `needs[0].kind === 'source_failed'`.
  - `overview lists unpublished behavior`: a saved draft gives a `needs` item of kind `unpublished`.
  - `overview has 8 weeks`: `weeks.length === 8`, and weeks with no conversations show zeros.
- [ ] **Step 2: Run** `cd agent && npx vitest run test/preview.test.ts test/overview.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - Overview reuses the `summaryFor` queries in `trust.ts`, plus one weekly `date_trunc('week', created_at)` query on `agent.conversations` covering 56 days.
  - Preview calls the brain with `preview: true`. It never touches `agent.events`, `agent.runs` or Chatwoot.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(agent): preview turns and overview data`.

### Task 5: Rails pass-through for behavior, channel modes, preview and overview

**Files:**
- Modify: `app/services/magpie/agent_client.rb`, `config/routes.rb` (inside `resource :ai_agent`)
- Create: `app/controllers/api/v1/accounts/ai_agents/behaviors_controller.rb` (`show`, `update`, `publish`), `inboxes_controller.rb` (`update`), `previews_controller.rb` (`create`), `overviews_controller.rb` (`show`)
- Test: `spec/controllers/api/v1/accounts/ai_agents/{behaviors,inboxes,previews,overviews}_controller_spec.rb`

**Interfaces:**
- Consumes: the agent routes from Tasks 1, 3 and 4.
- Produces:
  - `AgentClient#behavior(account_id)`
  - `#update_behavior(account_id, params)`
  - `#publish_behavior(account_id)`
  - `#update_inbox_mode(account_id, inbox_id, mode)`
  - `#preview(account_id, messages:, customer:, use_draft:)`
  - `#overview(account_id)`
  - Routes (all under `/api/v1/accounts/:account_id/ai_agent`):
    - `GET` and `PUT /behavior`
    - `POST /behavior/publish`
    - `PUT /inboxes/:inbox_id`
    - `POST /preview`
    - `GET /overview`

- [ ] **Step 1: Write the failing specs:**
  - An agent (non-admin) gets 401 on every route.
  - The agent's 422 and 409 reach the browser as the same status, with its `error` text, through `AgentClient::Rejected`. Add a `Conflict < Error` class for 409.
  - `PUT /inboxes/:inbox_id` with an inbox from another account answers 404.
- [ ] **Step 2: Run** `bundle exec rspec spec/controllers/api/v1/accounts/ai_agents/`. Expected: FAIL.
- [ ] **Step 3: Implement it** on the pattern of `ai_agents/tests_controller.rb`. Strong params only.
- [ ] **Step 4: Run** the same specs and `bundle exec rubocop` on the changed files. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(ai-agent): API for behavior, channel modes, preview and overview`.

### Task 6: The AI Agent tab: route, sidebar item, sub-menu and moved screens

**Files:**
- Create: `routes/dashboard/aiAgent/aiAgent.routes.js`, `AgentLayout.vue`, `components/AgentNav.vue`, `pages/Knowledge.vue`, `pages/Tests.vue`
- Move: `KnowledgeSources.vue`, `AppConnections.vue`, `ReplayTests.vue`, `UsageSummary.vue`, `Traces.vue` and their specs into `routes/dashboard/aiAgent/`
- Modify: `routes/dashboard/dashboard.routes.js`, `components-next/sidebar/Sidebar.vue`, `api/aiAgent.js`
- Delete: `routes/dashboard/settings/aiAgent/Index.vue`. In `settings/aiAgent/aiAgent.routes.js`, keep only a redirect from `settings/ai-agent` to `ai_agent_overview`.
- Test: `routes/dashboard/aiAgent/specs/AgentNav.spec.js`

**Interfaces:**
- Produces:
  - Route names: `ai_agent_overview` (`accounts/:accountId/ai-agent`), `ai_agent_knowledge`, `ai_agent_behavior`, `ai_agent_tests`, `ai_agent_channels`, `ai_agent_performance` and `ai_agent_traces`
  - `AgentNav` props: `{ badges: { knowledge?: number, behavior?: number, tests?: number } }`
  - `AgentLayout` slots: `default` for the page, and it renders `TryPanel` (Task 8) on the right at 1280px and wider.

- [ ] **Step 1: Write the failing test.** `AgentNav.spec.js` checks two things:
  - It renders 6 links in this order: Overview, Knowledge, Behavior, Tests, Channels, Performance.
  - With `badges.tests = 1`, it shows a badge with the accessible name "1 failing test".
- [ ] **Step 2: Run** `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/AgentNav.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - Sidebar: "AI Agent" goes after Conversations with the `i-lucide-sparkles` icon, for administrators only.
  - The Knowledge page holds `KnowledgeSources` and, below it, `AppConnections` titled "Connected apps".
  - The Tests page holds `ReplayTests`, plus a "See traces" link to `ai_agent_traces`.
- [ ] **Step 4: Run** `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent` and `pnpm exec eslint` on the changed files. Expected: PASS. The moved specs pass unchanged apart from their import paths.
- [ ] **Step 5: Commit** with `feat(ai-agent): give Magpie its own tab`.

### Task 7: Behavior page and publish bar

**Files:**
- Create: `pages/Behavior.vue`, `components/PublishBar.vue`
- Test: `specs/Behavior.spec.js`, `specs/PublishBar.spec.js`

**Interfaces:**
- Consumes: `GET`/`PUT /ai_agent/behavior` and `POST /ai_agent/behavior/publish` from Task 5.
- Produces: `PublishBar` props `{ unpublished: boolean, failingTests: number }`. It emits `publish`. It sits in the header of every AI Agent page.

- [ ] **Step 1: Write the failing tests:**
  - `shows the character count`: typing 3,990 characters shows "3,990 / 4,000".
  - `marks changed fields`: after the tone changes, a "Changed" tag shows next to Tone.
  - `saves as a draft`: a change calls `PUT` with `updated_at` and does not publish.
  - `warns before publishing with a failing test`: with `failingTests: 1`, the button reads "Publish anyway" and a line says "1 test is failing."
  - `shows the conflict message`: a 409 shows "Someone else changed this. Reload to see their changes."
- [ ] **Step 2: Run** `pnpm test .../aiAgent/specs/Behavior.spec.js .../PublishBar.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it** with the components-next inputs and buttons.
  - Tone is a 3-button segmented control (Warm, Neutral, Formal).
  - Handoff rules are checkboxes. The four presets match the canvas, and "Add your own rule" allows up to 10.
  - Saving happens 800ms after the last keystroke.
- [ ] **Step 4: Run** the tests and eslint. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(ai-agent): Behavior page with draft and publish`.

### Task 8: Try Magpie panel

**Files:**
- Create: `components/TryPanel.vue`
- Test: `specs/TryPanel.spec.js`

**Interfaces:**
- Consumes: `POST /ai_agent/preview` from Task 5.
- Produces: `TryPanel`, with no props. It keeps its chat in component state, and "Start over" clears it.

- [ ] **Step 1: Write the failing tests:**
  - `sends the whole chat`: the second message sends both customer messages and Magpie's first reply.
  - `uses unpublished changes by default`: the first call has `use_draft: true`, and unticking the box sends `false`.
  - `lists what Magpie did`: the `steps` labels show as a checked list above the reply.
  - `shows the hourly limit message`: a 429 shows its `error` text where the reply would be.
- [ ] **Step 2: Run** `pnpm test .../aiAgent/specs/TryPanel.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - "Chat as" offers two choices: "A signed-in customer" (an email field, `verified: true`) and "A new visitor".
  - Below 1280px the panel becomes a "Try Magpie" button that opens it as a side sheet.
- [ ] **Step 4: Run** the tests and eslint. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(ai-agent): Try Magpie panel`.

### Task 9: Overview, Channels and Performance pages

**Files:**
- Create: `pages/Overview.vue`, `pages/Channels.vue`, `pages/Performance.vue`, `components/NeedsYouList.vue`, `components/ChannelModeRow.vue`, `components/WeeklyChart.vue`
- Test: `specs/Overview.spec.js`, `specs/Channels.spec.js`, `specs/WeeklyChart.spec.js`

**Interfaces:**
- Consumes: `GET /ai_agent/overview`, `GET /ai_agent` (with `inboxes`) and `PUT /ai_agent/inboxes/:id` from Task 5.

- [ ] **Step 1: Write the failing tests:**
  - `writes the summary sentence`: for `{conversations: 1240, solved_by_magpie: 812}` against a previous rate of 61%, the page shows "Magpie solved 812 of 1,240 chats on its own. That's 65%, up 4 points from last month."
  - `first month has no comparison`: with `previous_30_days.conversations === 0`, the sentence ends after "65%."
  - `empty state`: with 0 conversations, the page shows "No chats yet. Turn Magpie on for a channel to get started." and a link to Channels.
  - `links each need`: an item of kind `test_failing` links to `ai_agent_tests`.
  - `keeps the old mode when auto is refused`: a 422 on `PUT` puts the control back to Draft and shows the error under that row.
  - `WeeklyChart` has `role="img"` and an `aria-label` that lists every week's share of chats solved.
- [ ] **Step 2: Run** `pnpm test .../aiAgent/specs/Overview.spec.js .../Channels.spec.js .../WeeklyChart.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
  - `WeeklyChart` is a hand-drawn SVG with 100% stacked bars. Solved uses `n-brand`, handed off uses `n-blue-5`, and the axis is labelled at 50% and 100%. No chart library is added.
  - Channels lists every inbox in the account, with a segmented Off, Draft and Auto control.
- [ ] **Step 4: Run** the tests and eslint. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(ai-agent): Overview, Channels and Performance pages`.

### Task 10: Check it for real, then update the docs

**Files:**
- Modify: `docs/magpiereply.md` (the AI Agent tab replaces Settings → AI agent), `docs/ai-agent-plan.md` (mark which parts of features 1 to 40 this delivers)

- [ ] **Step 1:** Run `pnpm dev` with the agent and brain. Then check each page in a browser at 1440, 1280, 768 and 375px, using the keyboard only. Expected: no sideways scroll on the page (tables scroll inside their own box), visible focus on every control, and the Try panel turning into a button below 1280px.
- [ ] **Step 2:** Run the full suites: `bundle exec rspec spec/controllers/api/v1/accounts/ai_agents`, `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`, `cd agent && npx vitest run` and `cd brain && pytest`. Expected: all pass.
- [ ] **Step 3: Commit** with `docs: AI Agent tab`.

---

## What this adds to the monthly bill

There are no new servers or paid services. The cost comes from Claude tokens:

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Try Magpie previews: about 100 messages per team a month at ~$0.018 each (Sonnet 5.5 reply plus Haiku check, the figure from `docs/ai-agent-plan.md`) | ~$90 | ~$900 |
| Team instructions on every turn: up to ~1,000 extra cached input tokens, read at the cached-input price of Sonnet 5.5 (check) | ~$15 | ~$150 |
| **Total added** | **~$105** | **~$1,050** |

Previews count toward each team's spending cap, so one team can't run this up.

## Later plans (drawn on the canvas, not in this plan)

1. **Knowledge connectors:** Zendesk Guide, Intercom articles, HubSpot, Notion, Confluence and Google Drive, each with Sync or Import, plus a "Reconnect" button when a sign-in runs out.
2. **Import from another helpdesk:** articles, 12 months of tickets, contacts, macros and tags.
3. **Procedures:** jobs written in plain English, with hard steps and write actions in Stripe and Shopify. This is phase 4 in `docs/ai-agent-plan.md`.
4. **Tests by AI:** pretend-customer chats from start to finish, a saved test library, and "Write tests for me".
5. **Topics and suggested fixes:** topics sorted by Haiku, plus drafted articles and fixes on Performance.
6. **Keep your current helpdesk:** Magpie answering inside Zendesk, Intercom or HubSpot tickets.
