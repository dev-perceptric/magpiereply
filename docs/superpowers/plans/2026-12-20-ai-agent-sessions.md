# See What Happened (sub-plan C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Save a record of every AI turn, then show it on a Sessions page, a turn view and a Spend page, with a monthly cap and a per-conversation cap that hands the chat to a person instead of going silent.

**Architecture:** The brain returns more per turn: the rules it matched and how each was judged, tool results, and cost per model. The agent service writes one row per turn to a new `agent.turns` table, alongside today's `runs` and `drafts`. New internal routes list sessions (one per conversation), the turns of one conversation, and spend, and set both caps. Rails proxies them the way it proxies `runs` today. The dashboard gets Sessions, a turn view and Spend under Analyze. Sessions replaces Traces. Charts stay hand-made SVG like `WeeklyChart.vue`, so no chart library is added. A per-conversation cap is checked twice: the agent service checks before calling the brain, and the brain stops mid-turn when the turn would pass it. Either way the turn ends as a hand-off with `needs-human`.

**Tech Stack:** TypeScript, Hono, `pg`, zod and vitest (`agent/`); Rails 7 with RSpec; Vue 3 `<script setup>`, `components-next`, Tailwind and Vitest; Python 3.12, pydantic, pytest and Parlant 4.0.9 (`brain/`, vendored at `brain/parlant`).

**Spec:** `docs/superpowers/plans/2026-12-20-ai-agent-parlant-dashboard.md`, sections "Sessions and turn view", "Spend", "The AI Agent tab after this plan" (Analyze), "Brain work behind the screens" (Turn record), "Review focus" item 4 and "Monthly bill". Leftovers from `docs/superpowers/plans/2026-12-20-ai-agent-tools.md` ("Left for later": labels in Preview and the turn view). Code map used to write this plan: Parlant tracer events in `brain/parlant/src/parlant/core/engines/compass/tracing.py`, cost control in `core/cost_control.py`.

## Global Constraints

- Migration `agent/src/db/migrations/018_turns.sql` creates `agent.turns`:
  - `id bigserial primary key`, `team_id bigint not null references agent.teams (id) on delete cascade`, `run_id bigint references agent.runs (id) on delete set null`, `conversation_id bigint not null`, `inbox_id bigint`, `created_at timestamptz not null default now()`.
  - `channel text not null` (`'chat' | 'email'`, the value already sent to the brain), `engine text not null` (`'magpie' | 'parlant' | 'rule' | 'none'`), `mode text not null` (`'draft' | 'auto'`).
  - `outcome text not null`, one of `TURN_OUTCOMES = ['replied', 'drafted', 'held_back', 'handed_off', 'rule_hand_off', 'monthly_limit', 'conversation_cap', 'budget_stop', 'no_reply']`.
  - `handoff boolean not null default false`, `labels text[] not null default '{}'`.
  - `cost_usd numeric(12,5) not null default 0`, `tokens_in integer not null default 0`, `tokens_out integer not null default 0`, `seconds numeric(8,2)`.
  - `reply text`, `customer_message text`, and jsonb columns `matched`, `tools`, `sources`, `check`, `usage`, each `not null default '[]'` except `check` (nullable).
  - Indexes `turns_team_created_idx (team_id, created_at desc)` and `turns_conversation_idx (team_id, conversation_id, id)`.
- The same migration adds `agent.teams.conversation_cap_usd numeric(10,2)` (null means no cap).
- Turn records keep 180 days. A daily pg-boss job `purge-turns` deletes older rows in batches of 5,000.
- Stored sizes: `reply` and `customer_message` cut at 4,000 characters, each tool `result` cut at 2,000 characters of JSON (with `"truncated": true`), `matched` at 100 entries.
- Brain response gains four keys, on both engines:
  - `matched: [{id, title, kind, method, selected, rationale}]`. `kind` is `'policy' | 'observation' | 'core' | 'escalation' | 'procedure'`. `method` is `'quick' | 'model' | 'code' | 'prompt'` (quick = Parlant recall, model = Parlant rank, code = a function check, prompt = the Magpie engine, which only knows the lines named in its Sources line). `id` is our Train item id, or `null` for core rules.
  - `tool_results: [{name, arguments, result, refused}]` with the plain Magpie tool name.
  - `usage: [{model, input_tokens, cached_input_tokens, output_tokens, cost_usd}]`, one entry per model, `cost_usd` a string like today's.
  - `stopped: null | 'budget'`.
- Brain request gains `budget: {spent_usd: string, cap_usd: string} | null`, the conversation's spend before this turn and its cap.
- A conversation cap stop always ends in a hand-off: the agent hands the chat to people with the note "Magpie reached this conversation's limit of $X" and applies `needs-human`. The customer never gets silence.
- Internal routes (agent service, bearer `INTERNAL_API_KEY`), mounted like `trainRoutes`:
  - `GET /internal/accounts/:accountId/sessions` with query `before` (ISO time), `channel`, `label`, `outcome` (`solved | handed_off | open`), `handoff` (`true|false`), `min_cost`, `from`, `to`, `q`. 50 a page, newest last turn first.
  - `GET /internal/accounts/:accountId/sessions/:conversationId` returns `{conversation_id, turns: Turn[]}` in order.
  - `GET /internal/accounts/:accountId/spend?days=30` (`days` is 7, 30 or 90).
  - `PUT /internal/accounts/:accountId/caps` with `{monthly_cap_usd: number 0..100000, conversation_cap_usd: number 0.01..1000 | null}`. It replaces today's `PUT .../cap`, which is kept as an alias for one release.
- Rails routes under `resource :ai_agent`: `resources :sessions, only: [:index, :show], controller: 'ai_agents/sessions'`, `resource :spend, only: [:show], controller: 'ai_agents/spends'`, `resource :caps, only: [:update], controller: 'ai_agents/caps'`. Admin only, like every `ai_agents/` controller.
- Dashboard routes: `ai_agent_sessions` (`sessions`), `ai_agent_session` (`sessions/:conversationId`), `ai_agent_spend` (`spend`). `ai_agent_traces` redirects to `ai_agent_sessions`.
- Nav, Analyze group, in this order: Overview, Sessions `{ name: 'ai_agent_sessions', key: 'SESSIONS', icon: 'i-lucide-messages-square', subpages: ['ai_agent_session'] }`, Spend `{ name: 'ai_agent_spend', key: 'SPEND', icon: 'i-lucide-wallet' }`, Performance (its `subpages` drop `ai_agent_traces`).
- Icons in the turn view: quick match `i-lucide-zap`, model check `i-lucide-brain`, code check `i-lucide-code`, prompt `i-lucide-message-square`, tool `i-lucide-wrench`, source `i-lucide-book-open`, fact check passed `i-lucide-circle-check`, failed `i-lucide-circle-alert`, label `i-lucide-tag`, hand-off `i-lucide-user-round`, cost `i-lucide-coins`.
- No new dependency. Charts are SVG, built the way `components/WeeklyChart.vue` is.
- Copy rules (`CLAUDE.md`): new strings only in `app/javascript/dashboard/i18n/locale/en/aiAgent.json` and `config/locales/en.yml`; MagpieReply or Magpie in plain 9th-grade English; no "not X, Y" patterns; no "quietly"; Tailwind tokens and `components-next`, no new hex colors, no scoped CSS or inline styles.
- Rails: no raw SQL, strong params only, RuboCop at 150 characters.
- Agent service queries are team-scoped, bounded (`limit`), and use the two indexes above. No query scans `agent.turns` without `team_id`.
- Commits use Conventional Commits, never mention Claude, and end with the session's two trailer lines.

## Review Focus

1. **A conversation passes its cap in the middle of a turn.** The turn stops, the customer gets a person and `needs-human` lands on the chat. A row with outcome `budget_stop` is saved. Tests: Task 8 (`test_budget_stop_mid_turn`), Task 3 (`hands off when the brain stops for budget`).
2. **A turn never reaches the brain** (an escalation rule, the monthly limit, the conversation cap). It still gets a turn row with cost 0 and the right outcome, so Sessions shows every turn. Test: Task 3 (`records turns that skip the brain`).
3. **A tool returns a huge result** (a Shopify order list). The row stays small: the result is cut at 2,000 characters and marked. Test: Task 1 (`cuts long tool results`).
4. **A team with months of turns opens Sessions with a filter.** The query is one indexed, team-scoped read with a page limit, and filters combine. Test: Task 4 (`combines filters and pages by last turn`).
5. **Spend adds up the same way the monthly limit does.** Turns, tests and Preview try-outs are all counted, so the Spend total equals `monthSpend`. Test: Task 5 (`month total matches monthSpend`).

---

### Task 1: Turn table, types and recorder

**Files:**
- Create: `agent/src/db/migrations/018_turns.sql`, `agent/src/turns.ts`
- Modify: `agent/src/worker.ts` (schedule `purge-turns` daily), `agent/src/queue.ts` (queue name `PURGE_TURNS_QUEUE = 'purge-turns'`, schedule `'17 3 * * *'`)
- Test: `agent/test/turns.test.ts` (create)

**Interfaces:**
- Produces, in `turns.ts`:
  - `TURN_OUTCOMES` and `type TurnOutcome`.
  - `type TurnRecord = { teamId: number; runId: number | null; conversationId: number; inboxId: number | null; channel: 'chat' | 'email'; engine: 'magpie' | 'parlant' | 'rule' | 'none'; mode: 'draft' | 'auto'; outcome: TurnOutcome; handoff: boolean; labels: string[]; costUsd: number; tokensIn: number; tokensOut: number; seconds: number | null; reply: string | null; customerMessage: string | null; matched: Matched[]; tools: ToolResult[]; sources: {id: string; title: string; url: string | null}[]; check: {passed: boolean; unsupported: string[]} | null; usage: ModelUsage[] }`.
  - `recordTurn(db, record: TurnRecord): Promise<number>` returns the row id. It applies the size cuts from Global Constraints and never throws: on error it logs and returns `0`.
  - `conversationSpend(db, teamId, conversationId): Promise<number>` sums `agent.runs.cost_usd` for that conversation.
  - `purgeTurns(db, days = 180): Promise<number>` deletes in batches of 5,000 and returns the count.
  - `Matched`, `ToolResult` and `ModelUsage` types match the brain keys in Global Constraints (snake_case in JSON, camelCase in TS where the file already does so).

- [ ] **Step 1: Write the failing tests.** `saves a turn and reads it back` (every column), `cuts long tool results` (a 10,000-character result is stored at 2,000 characters with `truncated: true`), `cuts long replies`, `never throws` (a bad `teamId` returns `0`), `sums a conversation's spend` (two runs, one in another conversation), `purges turns older than 180 days` (keeps a 179-day-old row).
- [ ] **Step 2: Run them.** `cd agent && npx vitest run test/turns.test.ts`. Expected: FAIL, no table.
- [ ] **Step 3: Write the migration and `turns.ts`.** Add the purge queue and schedule beside `SYNC_QUEUE` in `queue.ts` and `worker.ts`.
- [ ] **Step 4: Run them.** Expected: PASS. Then `cd agent && npm test` (baseline 470).
- [ ] **Step 5: Commit.** `feat(agent): store one record per AI turn`

### Task 2: Brain client types

**Files:**
- Modify: `agent/src/brain.ts`
- Test: `agent/test/brain.test.ts`

**Interfaces:**
- Produces: `BrainTurnRequest.budget?: {spent_usd: string; cap_usd: string} | null`. `BrainTurnResult` gains `matched`, `tool_results`, `usage`, `stopped`, each optional with defaults `[]`, `[]`, `[]`, `null` when an older brain leaves them out, and `tools[].refused` (missing from the type today).

- [ ] **Step 1: Write the failing tests.** `sends the budget` (request body carries it), `fills defaults when an older brain leaves the new keys out`.
- [ ] **Step 2: Run them.** `cd agent && npx vitest run test/brain.test.ts`. Expected: FAIL.
- [ ] **Step 3: Update the types and fill defaults in `runTurn`.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(agent): read matched rules, tool results and usage from the brain`

### Task 3: Record every turn and enforce the conversation cap

**Files:**
- Modify: `agent/src/jobs/turn.ts`, `agent/src/trust.ts` (team row reads `conversation_cap_usd`)
- Test: `agent/test/turn-record.test.ts` (create), `agent/test/turn.test.ts` (existing expectations only where a new step changes them)

**Interfaces:**
- Consumes: Task 1 `recordTurn`, `conversationSpend`; Task 2 types.
- Produces: in `answerWithBrain`, exactly one `recordTurn` call for every customer turn that passes the "fresh customer message" check. Outcomes:
  - Monthly limit → `monthly_limit`, engine `none`.
  - Conversation cap already reached (`conversationSpend >= conversation_cap_usd`) → hand off with the cap note and `needs-human`, outcome `conversation_cap`, engine `none`. The brain is never called.
  - Escalation rule matched → `rule_hand_off`, engine `rule`.
  - Brain returns `stopped: 'budget'` → hand off with the cap note and `needs-human`, outcome `budget_stop`, the turn's cost still added to the run.
  - Otherwise: `replied` (auto-sent), `drafted` (draft saved in draft mode), `held_back` (auto mode, held back for a person), `handed_off` (`result.handoff`), or `no_reply`.
  - For turns that reach the brain, `engine` is `TurnDeps.engine`, set in `worker.ts` from `process.env.BRAIN_ENGINE ?? 'magpie'` (the brain response carries no engine name).
- The request to the brain carries `budget` when the team has a conversation cap, with `spent_usd` from `conversationSpend`.

- [ ] **Step 1: Write the failing tests.** `records a replied turn with matched rules, tools and cost`, `records a drafted turn`, `records turns that skip the brain` (monthly limit, escalation rule), `hands off at the conversation cap without calling the brain`, `hands off when the brain stops for budget` (asserts the note, the `needs-human` label call and the `budget_stop` row), `sends the budget only when a cap is set`.
- [ ] **Step 2: Run them.** `cd agent && npx vitest run test/turn-record.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Build the record once the outcome is known, at the end of each path. The hand-off paths reuse `handToPeople` (which applies `needs-human` after the sub-plan B fix wave).
- [ ] **Step 4: Run them, then `cd agent && npm test`.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(agent): record every turn and stop at the conversation cap`

### Task 4: Sessions and turns routes

**Files:**
- Create: `agent/src/sessions.ts`
- Modify: `agent/src/internal.ts` (mount `sessionRoutes(deps)` at `/accounts/:accountId/sessions`)
- Test: `agent/test/sessions.test.ts` (create)

**Interfaces:**
- Produces:
  - `GET /` → `{sessions: Session[], next_before: string | null}` where `Session = {conversation_id, channel, inbox_id, first_at, last_at, turns, cost_usd, labels: string[], handoff: boolean, outcome: 'solved' | 'handed_off' | 'open', last_reply: string | null}`. `outcome` uses `solvedSql` from `agent/src/overview.ts` and `agent.conversations.handed_off`. `labels` is the union across the conversation's turns.
  - Filters from Global Constraints. `q` matches `customer_message` or `reply` with `ilike` on the team's turns in the date range, or an exact conversation id when `q` is all digits. Date range defaults to the last 30 days, and `from`/`to` are capped at 90 days apart.
  - `GET /:conversationId` → `{conversation_id, turns}`, 200 turns at most, oldest first, each turn with every column from Task 1 in snake_case.
  - Bad query values return 400 through zod.

- [ ] **Step 1: Write the failing tests.** `lists sessions newest first`, `combines filters and pages by last turn` (channel + label + handoff, then `before`), `searches by words and by conversation id`, `shows one conversation's turns in order`, `keeps teams apart` (another team's turns never show), `refuses a 120-day range`.
- [ ] **Step 2: Run them.** `cd agent && npx vitest run test/sessions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with one grouped query over `agent.turns` joined to `agent.conversations` on `(team_id, conversation_id)`, `limit 51` for the next-page check.
- [ ] **Step 4: Run them.** Expected: PASS. Run `explain` on the list query with the team filter and paste the plan into the task report.
- [ ] **Step 5: Commit.** `feat(agent): sessions and turn routes`

### Task 5: Spend and caps routes

**Files:**
- Create: `agent/src/spend.ts`
- Modify: `agent/src/internal.ts` (mount `spendRoutes(deps)`; add `PUT /accounts/:accountId/caps`; keep `PUT .../cap` calling the same code), `agent/src/trust.ts` (`setCaps(db, teamId, {monthlyCapUsd, conversationCapUsd})`)
- Test: `agent/test/spend.test.ts` (create)

**Interfaces:**
- Produces: `GET /spend?days=30` →
  `{days: [{date: 'YYYY-MM-DD', cost_usd: string}], channels: [{channel, cost_usd}], top_conversations: [{conversation_id, turns, cost_usd}] (10), other: {tests_usd, preview_usd}, month: {cost_usd, cap_usd, cap_reached}, conversation_cap_usd: string | null}`.
  - `days` has one entry per day in the range, zero-filled, in UTC.
  - `month.cost_usd` equals `monthSpend(db, teamId)`.
- Produces: `PUT /caps` validates with zod and returns the new `{monthly_cap_usd, conversation_cap_usd}`.

- [ ] **Step 1: Write the failing tests.** `adds up spend by day and channel`, `zero-fills empty days`, `lists the ten costliest conversations`, `month total matches monthSpend` (turns + a test run + a Preview usage row), `sets both caps`, `clears the conversation cap with null`, `refuses a negative cap`, `the old cap route still works`.
- [ ] **Step 2: Run them.** `cd agent && npx vitest run test/spend.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(agent): spend report and caps`

### Task 6: Which rules matched, and how (brain)

**Files:**
- Create: `brain/magpie_brain/parlant_trace.py`
- Modify: `brain/magpie_brain/parlant_agents.py` (keep a `RuleRef` per created rule), `brain/magpie_brain/parlant_host.py` (append the recorder to the container's `CompositeTracer`, the way `UsageLedger` is added)
- Test: `brain/tests/test_parlant_trace.py` (create)

**Interfaces:**
- Produces, in `parlant_agents.py`: `RuleRef = {id: str | None, title: str, kind: Literal['policy','observation','core','escalation','procedure']}` and `TeamAgents.rule_refs(agent_id) -> dict[str, RuleRef]`, keyed by Parlant rule id, filled as each observation and policy is created. Titles are the team's own titles, unfenced.
- Produces, in `parlant_trace.py`: `RuleRecorder`, a Parlant `Tracer` that collects, per trace id, the span events `match.recall.yes/no`, `match.rank.yes/no`, `match.function.yes/no`, `rule.selected`, `rule.ruled_out`. `recording(trace_id)` is a context manager like `UsageLedger.recording`. `matched_for(trace_id, refs) -> list[dict]` returns one entry per rule that reached a decision, with `method` from its strongest match event (rank → `model`, function → `code`, recall → `quick`), `selected` from the decision event and `rationale` from the rank or decision event. Unknown rule ids are skipped.

- [ ] **Step 1: Write the failing tests.** `test_recall_only_rule_is_quick`, `test_ranked_rule_is_model_with_reasoning`, `test_ruled_out_rule_is_not_selected`, `test_unknown_rule_ids_are_skipped`, `test_refs_map_team_ids` (a built agent's refs give our guidance id and unfenced title for its policy and When observation, `core` for core rules), `test_traces_do_not_mix` (two trace ids at once).
- [ ] **Step 2: Run them.** `cd brain && .venv/bin/python -m pytest tests/test_parlant_trace.py -q`. Expected: FAIL.
- [ ] **Step 3: Implement.** Read the event names and attributes from `brain/parlant/src/parlant/core/engines/compass/tracing.py` (`rules_recalled`, `rules_ranked`, `rule_function_matched`, `rule_decision`).
- [ ] **Step 4: Run them, then the full brain suite.** Expected: PASS (baseline 267 passed, 1 skipped, plus the fix wave's additions).
- [ ] **Step 5: Commit.** `feat(brain): record which rules matched and how they were judged`

### Task 7: New response keys on both engines

**Files:**
- Modify: `brain/magpie_brain/engine.py` (`run_reply` response, `ToolLog` exposes results), `brain/magpie_brain/parlant_engine.py` (`_engine_turn` returns usage by model and the recorder's `matched`), `brain/tests/test_parlant_engine.py` (`RESPONSE_KEYS`), `brain/tests/test_engine.py`
- Test: same files

**Interfaces:**
- Consumes: Task 6 `RuleRecorder`, `rule_refs`.
- Produces: `matched`, `tool_results`, `usage` on both engines (`stopped` comes in Task 8 and is `None` here).
  - Magpie engine: `matched` lists the guidance lines named in the Sources line, each `method: 'prompt'`, `selected: true`, `rationale: None`, `kind: 'policy'`.
  - `tool_results` come from `ToolLog.outputs` paired with `tools_used`, plain names, refused calls included with `refused: true`.
  - `usage` groups by model and prices each entry with the same `PRICES` and `_parlant_cost` used for `cost_usd`, so the entries add up to `cost_usd`.

- [ ] **Step 1: Write the failing tests.** `test_response_has_exactly_todays_keys` gains the four keys. `test_magpie_engine_matched_is_prompt`, `test_tool_results_use_plain_names` (a `_checked` twin call), `test_usage_adds_up_to_cost` (both engines), `test_parlant_matched_rule_reaches_response` (the recorded policy carries our guidance id).
- [ ] **Step 2: Run them.** `cd brain && .venv/bin/python -m pytest tests/test_engine.py tests/test_parlant_engine.py -q`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full brain suite.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(brain): return matched rules, tool results and usage by model`

### Task 8: Conversation budget in the brain

**Files:**
- Modify: `brain/magpie_brain/engine.py` (`ReplyRequest.budget`; stop between tool rounds), `brain/magpie_brain/parlant_host.py` (a `ConversationBudget` cost-control policy added beside `SingleUseSessions`), `brain/magpie_brain/parlant_engine.py` (a turn denied by the policy returns `stopped: 'budget'` with status 200 instead of `EngineTurnFailed`)
- Test: `brain/tests/test_engine.py`, `brain/tests/test_parlant_host.py`, `brain/tests/test_parlant_engine.py`

**Interfaces:**
- Produces: `Budget = {spent_usd: Decimal, cap_usd: Decimal}` on `ReplyRequest` (default `None`).
  - Magpie engine: before each model call after the first, if `spent_usd` plus this turn's cost so far is at or above `cap_usd`, stop and return `reply: None`, `stopped: 'budget'`, with the cost so far.
  - Parlant: `ConversationBudget.check(context, work)` denies `WorkKind.STEP` and `WorkKind.TURN` once `spent_usd` plus the trace's live cost from `UsageLedger` reaches `cap_usd`, reading the budget from the same per-session registry pattern as `TURNS`. Parlant then emits a `ready` status with `cost_control` and no message, and `_engine_turn` maps that to `stopped: 'budget'`.
  - A request without `budget` behaves exactly as today.

- [ ] **Step 1: Write the failing tests.** `test_budget_already_spent_stops_before_model` (Magpie), `test_budget_stop_mid_turn` (Magpie: first call uses a tool and crosses the cap, so no second call runs), `test_parlant_budget_denial_returns_stopped` (status 200, `reply` empty, `stopped == 'budget'`), `test_no_budget_runs_as_before`, `test_engine_failure_still_502` (a real failure keeps returning 502).
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Read `brain/parlant/src/parlant/core/cost_control.py` and `compass/engine.py` `_gate_turn_with_cost_control` for the policy and status shapes.
- [ ] **Step 4: Run the full brain suite.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(brain): stop a turn when the conversation budget runs out`

### Task 9: Rails proxy for sessions, spend and caps

**Files:**
- Create: `app/controllers/api/v1/accounts/ai_agents/sessions_controller.rb`, `spends_controller.rb`, `caps_controller.rb`
- Modify: `config/routes.rb`, `app/services/magpie/agent_client.rb` (`sessions(account_id, filters)`, `session_turns(account_id, conversation_id)`, `spend(account_id, days:)`, `set_caps(account_id, monthly_cap_usd:, conversation_cap_usd:)`)
- Test: `spec/requests/api/v1/accounts/ai_agent_sessions_spec.rb`, `spec/requests/api/v1/accounts/ai_agent_spend_spec.rb` (create)

**Interfaces:**
- Produces: the Rails routes in Global Constraints. `sessions#index` passes only the permitted filter keys (`before channel label outcome handoff min_cost from to q`). `caps#update` permits `monthly_cap_usd` and `conversation_cap_usd` (which may be `nil`). Errors from the agent service map through `BaseController` like the runs controller.

- [ ] **Step 1: Write the failing specs** with WebMock stubs on the internal URLs, as in `ai_agent_activity_spec.rb`: index passes filters and drops unknown keys, show returns turns, spend passes `days`, caps update sends both values and accepts `null`, an agent (non-admin) gets 401, a 400 from the agent service reaches the client as 400.
- [ ] **Step 2: Run them.** `eval "$(rbenv init -)"; unset DATABASE_URL; POSTGRES_HOST=localhost POSTGRES_USERNAME=postgres POSTGRES_PASSWORD=postgres RAILS_ENV=test bundle exec rspec spec/requests/api/v1/accounts/ai_agent_sessions_spec.rb spec/requests/api/v1/accounts/ai_agent_spend_spec.rb`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then `bundle exec rubocop` on the changed files.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): proxy sessions, spend and caps`

### Task 10: Dashboard API, routes, nav and copy

**Files:**
- Modify: `app/javascript/dashboard/api/aiAgent.js` (`sessions(filters)`, `session(conversationId)`, `spend(days)`, `setCaps(caps)`), `aiAgent/aiAgent.routes.js`, `aiAgent/components/AgentNav.vue`, `en/aiAgent.json`
- Create: stub pages `aiAgent/pages/Sessions.vue`, `aiAgent/pages/Session.vue`, `aiAgent/pages/Spend.vue` (header only), `aiAgent/constants/turns.js` (`OUTCOMES` with label key and `Label` color per outcome, `METHOD_ICONS`)
- Test: `app/javascript/dashboard/api/specs/aiAgent.spec.js`, `aiAgent/specs/aiAgent.routes.spec.js`, `aiAgent/specs/AgentNav.spec.js`, `aiAgent/specs/Phase2.spec.js`

(`aiAgent/` is `app/javascript/dashboard/routes/dashboard/aiAgent/`, and `en/` is `app/javascript/dashboard/i18n/locale/en/`.)

**Interfaces:**
- Produces: the routes, nav order and icons in Global Constraints; `ai_agent_traces` redirects to `ai_agent_sessions`. `OUTCOMES` colors: `replied` teal, `drafted` blue, `held_back` amber, `handed_off` amber, `rule_hand_off` amber, `monthly_limit` ruby, `conversation_cap` ruby, `budget_stop` ruby, `no_reply` slate.

- [ ] **Step 1: Write the failing specs.** API methods hit the right URLs with params; route names resolve; the Analyze group order is Overview, Sessions, Spend, Performance; the old traces path lands on Sessions.
- [ ] **Step 2: Run them.** `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/specs/aiAgent.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Delete `Traces.vue` once nothing routes to it, and move any `Phase2.spec.js` cases that tested it to the new specs.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): add Sessions and Spend to Analyze`

### Task 11: Sessions page

**Files:**
- Modify: `aiAgent/pages/Sessions.vue`, `en/aiAgent.json`
- Create: `aiAgent/components/SessionFilters.vue`
- Test: `aiAgent/specs/Sessions.spec.js` (create)

**Interfaces:**
- Consumes: Task 10 `aiAgentAPI.sessions`, `OUTCOMES`; `constants/channelGroups.js` for channel names.
- Produces: a table (`components-next/table`) with columns When (last turn), Conversation (link to the turn view), Channel, Turns, Labels (`Label` chips with `i-lucide-tag`), Outcome, Cost. Filters: search box, channel, label, outcome, "Handed off", minimum cost, date range (7, 30, 90 days). Filters live in the URL query so a link reopens the same view. "Load more" uses `next_before`. Empty state uses `EmptyStateLayout`.

- [ ] **Step 1: Write the failing specs.** Rows render from the API; changing a filter calls the API with it and updates the URL query; "Load more" appends; clicking a row opens `ai_agent_session`; the empty state shows when there are no sessions.
- [ ] **Step 2: Run them.** `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Sessions.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use shared request-cancellation utilities when a filter changes before the last request ends.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): Sessions list with filters`

### Task 12: Turn view

**Files:**
- Modify: `aiAgent/pages/Session.vue`, `en/aiAgent.json`
- Create: `aiAgent/components/TurnCard.vue`
- Test: `aiAgent/specs/Session.spec.js` (create)

**Interfaces:**
- Consumes: Task 10 `aiAgentAPI.session`, `OUTCOMES`, `METHOD_ICONS`.
- Produces: one `TurnCard` per turn, showing:
  - Time, outcome, engine and cost with tokens.
  - The customer message and the reply (or the hand-off note).
  - Matched rules, grouped as "Used" (selected) and "Checked, not used", each with its method icon and label ("Quick match", "Model check", "Code check", "Named in the reply") and the rationale under it when there is one. A rule with an `id` links to its page (`ai_agent_guidance` for policies, `ai_agent_observations`, `ai_agent_escalation`, `ai_agent_procedure`).
  - Tools run, each with its inputs and result in a collapsible block, and "Refused" when refused.
  - Sources, with links.
  - The fact check, passed or failed with the unsupported lines.
  - Labels added.
  - Cost by model from `usage`.
- A link back to the conversation in the inbox, like `Traces.vue` builds today.

- [ ] **Step 1: Write the failing specs.** All sections render from a full turn; a turn that skipped the brain shows only time, outcome and message; "Checked, not used" lists unselected rules; a long tool result stays collapsed until opened; a policy link goes to the Policies page.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): turn view`

### Task 13: Spend page

**Files:**
- Modify: `aiAgent/pages/Spend.vue`, `en/aiAgent.json`
- Create: `aiAgent/components/DailySpendChart.vue` (SVG, same build as `WeeklyChart.vue`), `aiAgent/components/CapsForm.vue`
- Test: `aiAgent/specs/Spend.spec.js` (create)

**Interfaces:**
- Consumes: Task 10 `aiAgentAPI.spend`, `aiAgentAPI.setCaps`; `components/UsageSummary.vue` for the month bar.
- Produces: the month bar (cost against cap), a daily bar chart with an `aria-label` that reads the total, a range switch (7, 30, 90 days), cost by channel, the ten costliest conversations (linking to the turn view), tests and Preview cost as their own line, and a caps form:
  - "Monthly limit" in dollars (0 to 100,000).
  - "Limit per conversation" in dollars, empty for no limit (0.01 to 1,000), with the hint "When a conversation reaches this, Magpie hands it to your team."
  - Save sends both; errors show under the field.

- [ ] **Step 1: Write the failing specs.** The chart draws one bar per day; switching the range refetches; the ten conversations link to the turn view; saving caps sends both values; clearing the conversation limit sends `null`; an out-of-range value shows an error and sends nothing.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): Spend page with monthly and conversation limits`

### Task 14: Overview gains top labels and spend

**Files:**
- Modify: `agent/src/overview.ts` (`top_labels: [{label, conversations}]` for the last 30 days, 5 at most, from `agent.turns`), `aiAgent/pages/Overview.vue`, `en/aiAgent.json`
- Test: `agent/test/overview.test.ts`, `aiAgent/specs/Overview.spec.js`

**Interfaces:**
- Produces: the overview response gains `top_labels` and `month: {cost_usd, cap_usd}`. The page shows a "Top labels" card (each label links to Sessions filtered by it) and a spend line linking to Spend.

- [ ] **Step 1: Write the failing tests** in both files.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): top labels and spend on Overview`

### Task 15: Labels and matched rules in Preview

**Files:**
- Modify: `agent/src/preview.ts` (the result gains `labels`, `cost_usd` and `matched` from the brain), `aiAgent/components/PreviewTimeline.vue`, `en/aiAgent.json`
- Test: `agent/test/preview.test.ts`, `aiAgent/specs/PreviewPanel.spec.js`

**Interfaces:**
- Produces: each Preview turn shows the labels it would add, its cost, and the matched rules with method icons, reusing the matched-rule list markup from `TurnCard.vue` (extract it to `aiAgent/components/MatchedRules.vue` so both use it).

- [ ] **Step 1: Write the failing tests.**
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ai-agent): labels, cost and matched rules in Preview`

### Task 16: End-to-end check and docs

**Files:**
- Modify: `agent/test/turn-record.test.ts` (one test through the real brain client against a stub brain server returning every new key), `docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md` (a short "Sessions and Spend" section pointing to this plan), `docs/magpiereply.md` (running cost line for turn storage)

- [ ] **Step 1: Write the end-to-end test.** A customer turn runs through `handleTurn` with a stub brain returning `matched`, `tool_results`, `usage`; then `GET /sessions` and `GET /sessions/:id` return it with every field.
- [ ] **Step 2: Run every suite.**
  - `cd agent && npm test`.
  - `cd brain && .venv/bin/python -m pytest -q`.
  - `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/specs/aiAgent.spec.js`.
  - `eval "$(rbenv init -)"; unset DATABASE_URL; POSTGRES_HOST=localhost POSTGRES_USERNAME=postgres POSTGRES_PASSWORD=postgres RAILS_ENV=test bundle exec rspec spec/requests/api/v1/accounts/ai_agent_sessions_spec.rb spec/requests/api/v1/accounts/ai_agent_spend_spec.rb spec/requests/api/v1/accounts/ai_agent_activity_spec.rb spec/requests/api/v1/accounts/ai_agent_train_spec.rb`.
  - Expected: all PASS.
- [ ] **Step 3: Update the docs** in the warm voice from `CLAUDE.md`.
- [ ] **Step 4: Commit.** `test(ai-agent): turn record from brain to Sessions`

## Left for later sub-plans

- **"Fix this" on a turn** opens ⌘K Ask AI with the turn loaded. Ask AI is sub-plan D, so the turn view gets the button then.
- **Cost by stage** (matching, writing, fact check, tool review). Parlant reports usage per model, and the brain does not tag stages yet. The turn view shows cost by model for now.
- **Exporting sessions** as CSV.
- **Parlant's own `SessionBudget`.** Sessions are single-use in the brain, so its ledger never builds up across turns. We pass the conversation's spend in instead. If sessions become long-lived, switch to it.

## Monthly bill

Prices marked "check" were not confirmed on the vendor's own page. Turn volume is the fork plan's 2,500 turns a team a month: 125,000 at Beta and 1.25 million at Growth. No new model calls are added, so Claude token spend does not change.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Sessions, turn view, Spend, caps | $0 (same servers) | $0 |
| Turn records: about 4 KB a turn with the size cuts, kept 180 days, so about 3 GB at Beta and 30 GB at Growth once full | about 3 GB more Postgres, ~$1 a month at $0.25 a GB (check) | about 30 GB more Postgres, ~$8 a month at $0.25 a GB (check) |
| Claude tokens | $0 added | $0 added |
| **Added** | **about $1 a month** | **about $8 a month** |

The master plan guessed 2 GB a month at Growth with no limit on how long rows are kept. The 180-day purge keeps storage flat once it's full.
