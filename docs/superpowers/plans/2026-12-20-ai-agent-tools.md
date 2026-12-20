# Agent and Tools (sub-plan B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Agent page (Instructions, Behavior, Safety, Models) and a Tools page with a "Moves money or changes data" switch, let a policy raise effort or ask for a second check, and copy the labels Magpie applies onto the inbox conversation.

**Architecture:** Two new Train sections ride the same draft, publish and version path as sub-plan A's: `agent` (persona, company summary, effort, max steps, moderation, message review, tool review) and `tools` (the list of tools marked consequential). Policies gain two switches. The brain's `Train` carries all of it. `parlant_agents.py` passes the settings to `create_agent` and the policy switches to `trigger_effort` and `trigger_tool_review`. `parlant_tools.py` attaches a consequential twin of each flagged tool. Both engines return a `labels` list, and the agent service merges it onto the Chatwoot conversation. Rails creates matching account labels on publish so they show in the inbox. On `ENGINE=magpie` (today's default) only persona, company summary and max steps change replies. The rest is saved and takes effect when the Parlant engine becomes the default.

**Tech Stack:** TypeScript and zod with vitest (`agent/`), Rails 7 with RSpec, Vue 3 `<script setup>` with `components-next`, Tailwind and Vitest, Python 3.12 with pydantic and pytest (`brain/`), Parlant 4.0.9 (installed at `brain/.venv/lib/python3.12/site-packages/parlant`).

**Spec:** `docs/superpowers/plans/2026-12-20-ai-agent-parlant-dashboard.md`, sections "Screens › Agent, Tools, Escalation", "Brain work behind the screens" and "Monthly bill". Leftovers from `docs/superpowers/plans/2026-12-20-ai-agent-rules.md` ("Left for later sub-plans"). Background: `docs/research/2026-12-20-parlant-feature-map.md`.

## Global Constraints

- New section keys: `agent` and `tools`, appended to `SECTIONS` in that order after `glossary`.
- `agent` fields and defaults:
  - `persona: string` (max 500, default `""`).
  - `company_summary: string` (max 1000, default `""`).
  - `effort: 'low' | 'medium' | 'high'` (default `'low'`, today's value).
  - `max_steps: integer 2..10` (default `6`, today's value).
  - `moderation: 'off' | 'on'` (default `'off'`).
  - `message_review: boolean` (default `false`).
  - `tool_review: boolean` (default `false`).
- `tools` fields and defaults: `consequential: ToolName[]` (unique, default `['propose_refund']`).
- `ToolName` is exactly `'list_recent_charges' | 'propose_refund' | 'shopify_orders' | 'send_verification_code' | 'transfer_to_human' | 'start_procedure' | 'call_linear'`. `transfer_to_human` can never be consequential.
- New guidance item fields: `raise_effort: boolean` (default `false`) and `review_tools: boolean` (default `false`).
- A use of kind `tool` is recorded per turn under the tool's `ToolName`. A tool name outside the list (a team's Linear tool) counts as `call_linear`.
- The label Magpie applies on every hand-off is `needs-human` (constant `NEEDS_HUMAN` in `brain/magpie_brain/train.py` and `agent/src/train/types.ts`).
- Parlant mapping:
  - `effort` → `create_agent(effort=EFFORTS[effort])`, with `EFFORTS = {"low": p.Effort.LOW, "medium": p.Effort.MEDIUM, "high": p.Effort.HIGH}`.
  - `max_steps` → `create_agent(max_steps=...)`. The Magpie engine runs `max_steps - 1` tool rounds.
  - `moderation` → `p.Moderation.OFF` or `p.Moderation.ON`. Route `moderation.agent` goes to `HaikuModerator`, and `moderation.customer` goes to the `"null"` provider.
  - `message_review`, `tool_review` → the `create_agent` arguments of the same names.
  - `raise_effort` → `create_policy(trigger_effort=p.Effort.HIGH)`.
  - `review_tools` → `create_policy(trigger_tool_review=True)`.
  - A consequential tool → its twin `p.tool(name=f"{name}_checked", consequential=True)(entry.function)` is attached in place of the plain tool.
- Labels returned by the brain:
  - Parlant: the session's `labels` after the turn, plus `needs-human` when the turn handed off.
  - Magpie engine: the labels of the guidance lines named in the Sources line, plus `needs-human` when the turn handed off.
  - Always sorted and unique.
- Labels reach the inbox by a merge: the agent reads the conversation's labels right before writing and only adds. It never removes a label.
- Routes and nav:
  - `ai_agent_agent` at `/ai-agent/agent`, a top-level link right after Get started: `{ name: 'ai_agent_agent', key: 'AGENT', icon: 'i-lucide-bot', section: 'agent' }`.
  - `ai_agent_tools` at `/ai-agent/tools`, in Train right after Glossary: `{ name: 'ai_agent_tools', key: 'TOOLS', icon: 'i-lucide-wrench', section: 'tools' }`.
  - Name, tone and length (`basics`) move from the Policies page to the Agent page.
- Icons: effort `i-lucide-gauge`, safety `i-lucide-shield-check`, models `i-lucide-cpu`, instructions `i-lucide-message-square-text`; tools `i-lucide-receipt` (charges), `i-lucide-undo-2` (refund), `i-lucide-shopping-bag` (orders), `i-lucide-mail-check` (verification), `i-lucide-user-round` (hand-off), `i-lucide-list-checks` (procedures), `i-lucide-circle-dot` (Linear); source chips `i-lucide-box` (built in), `i-lucide-plug` (app), `i-lucide-plug-zap` (MCP).
- Costs shown in the UI, per turn or per run, live in `constants/agentSettings.js` as `COSTS = { moderation: 0.0002, message_review: 0.001, tool_review: 0.001, effort_medium: 0.0005, effort_high: 0.002, raise_effort: 0.001 }` (dollars, all "check", see Monthly bill).
- Copy rules (`CLAUDE.md`):
  - New strings go only in `app/javascript/dashboard/i18n/locale/en/aiAgent.json` and `config/locales/en.yml`.
  - User-facing copy says MagpieReply or Magpie, in plain 9th-grade English.
  - Avoid "not X, Y" patterns and the word "quietly".
  - Use Tailwind tokens and `components-next`, with no new hex colors and no scoped CSS. Lucide icons through `i-lucide-*` classes.
- Rails: no raw SQL, `find_or_create_by!` for labels, strong params only.
- Commits use Conventional Commits, never mention Claude, and end with the session's two trailer lines.

## Review Focus

1. **A teammate adds a label while Magpie is answering.** Magpie's labels are added and the teammate's label stays. Test: Task 4 (`keeps labels a teammate added`).
2. **A team marks `transfer_to_human` as consequential, by hand-editing the API.** Saving is refused, so a second check never stands between a customer and a person. Test: Task 1 (`refuses a check on hand-off`).
3. **A team turns moderation on.** The agent builds without error even though Anthropic has no moderation model, because both moderation routes resolve. Test: Task 9 (`test_agent_settings_come_from_train`).
4. **A team flags a tool and nothing else changes.** The next turn uses a new agent that offers the `_checked` twin, and the turn still records the tool under its own name. Tests: Task 10 (`test_flagged_tool_gets_checked_twin`, `test_twin_records_magpie_name`).
5. **An older draft with no `agent` or `tools` row, or a v2 policy without the new switches.** It parses, publishes and builds an agent with today's settings (Low effort, 6 steps, checks off, refunds checked). Tests: Task 1 (`fills defaults for a missing agent section`), Task 7 (`test_defaults_match_today`).

---

### Task 1: Agent service types, schemas and migration

**Files:**
- Modify: `agent/src/train/types.ts`, `agent/src/train/schemas.ts`, `agent/src/uses.ts`, `agent/test/helpers.ts` (`POLICY_DEFAULTS` gains the two switches)
- Create: `agent/src/db/migrations/017_agent_and_tools.sql`
- Test: `agent/test/train-schemas-agent.test.ts` (create)

**Interfaces:**
- Produces, in `types.ts`:
  - `SECTIONS` gains `'agent' | 'tools'`.
  - `TOOL_NAMES` (the seven names in Global Constraints, in that order) and `ToolName`.
  - `NEEDS_HUMAN = 'needs-human'`.
  - `AgentSettings = { persona; company_summary; effort: 'low'|'medium'|'high'; max_steps: number; moderation: 'off'|'on'; message_review: boolean; tool_review: boolean }`.
  - `ToolSettings = { consequential: ToolName[] }`.
  - `GuidanceItem` gains `raise_effort: boolean` and `review_tools: boolean`.
  - `SectionValues` and `DEFAULTS` gain `agent` and `tools` with the Global Constraints defaults.
- Produces, in `schemas.ts`: `MAX_PERSONA=500`, `MAX_COMPANY_SUMMARY=1000`, `MIN_STEPS=2`, `MAX_AGENT_STEPS=10`, and `SCHEMAS` entries for both sections. Every `agent` field uses `.default(...)`.
- Produces, in `uses.ts`: `USE_KINDS` gains `'tool'`.
- Produces, in `017_agent_and_tools.sql`:
  - The `train_sections_section_check` constraint is rebuilt like migration 016, with `'agent', 'tools'` added.
  - `item_uses_kind_check` is rebuilt with `'tool'` added.

- [ ] **Step 1: Write the failing tests.**

```ts
import { describe, expect, it } from 'vitest';
import { parseSection } from '../src/train/schemas.js';
import { DEFAULTS } from '../src/train/types.js';

describe('agent section', () => {
  it('fills defaults for a missing agent section', () => {
    expect(parseSection('agent', {})).toEqual({ ok: true, value: DEFAULTS.agent });
    expect(DEFAULTS.agent).toEqual({ persona: '', company_summary: '', effort: 'low', max_steps: 6, moderation: 'off', message_review: false, tool_review: false });
  });
  it('refuses max steps out of range', () => {
    expect(parseSection('agent', { max_steps: 11 })).toEqual({ ok: false, error: 'Max steps runs from 2 to 10.' });
  });
  it('refuses a long persona', () => {
    expect(parseSection('agent', { persona: 'x'.repeat(501) })).toEqual({ ok: false, error: 'The persona can be 500 characters at most.' });
  });
});

describe('tools section', () => {
  it('defaults to checking refunds', () => {
    expect(DEFAULTS.tools).toEqual({ consequential: ['propose_refund'] });
  });
  it('refuses a check on hand-off', () => {
    expect(parseSection('tools', { consequential: ['transfer_to_human'] }))
      .toEqual({ ok: false, error: "Handing off to a person can't wait for a check." });
  });
  it('refuses an unknown or repeated tool', () => {
    expect(parseSection('tools', { consequential: ['delete_account'] }).ok).toBe(false);
    expect(parseSection('tools', { consequential: ['propose_refund', 'propose_refund'] }))
      .toEqual({ ok: false, error: 'A tool is listed twice.' });
  });
});

describe('policy switches', () => {
  it('default to off on an older policy', () => {
    const item = { id: 'a', category: 'other', title: 'T', text: 'Do it.', enabled: true };
    const r = parseSection('guidance', { items: [item] });
    expect(r.ok && r.value.items[0]).toMatchObject({ raise_effort: false, review_tools: false });
  });
});
```

- [ ] **Step 2: Run the tests to check they fail.** Run `cd agent && npx vitest run test/train-schemas-agent.test.ts`. Expected: FAIL. The sections don't exist.
- [ ] **Step 3: Implement the types, schemas, use kind and migration.** Add the persona and summary errors in the existing style ("The company summary can be 1,000 characters at most.").
- [ ] **Step 4: Run the agent's whole test suite.** Run `cd agent && npm test`. Expected: PASS. `train-sections.test.ts` and `train-routes.test.ts` must pass with the longer `SECTIONS` list, and the migration must apply in `freshDb`.
- [ ] **Step 5: Commit.** Use the message `feat(agent): agent and tools Train sections, policy effort and review switches`.

### Task 2: What the agent sends the brain

**Files:**
- Modify: `agent/src/train/for-brain.ts`
- Test: `agent/test/for-brain-agent.test.ts` (create)

**Interfaces:**
- Consumes: Task 1 types.
- Produces: `BrainTrain` gains `agent: AgentSettings` and `consequential_tools: ToolName[]`. Guidance items carry `raise_effort` and `review_tools` (already passed through by the spread).
- Produces: `TrainSections` and `readTrainSections` include `agent` and `tools`.

- [ ] **Step 1: Write the failing test.** Build `TrainSections` from `DEFAULTS` with `agent.effort = 'high'`, `tools.consequential = ['shopify_orders']` and one guidance item with `raise_effort: true`. Assert `brainTrainFrom(sections)` has `agent` equal to the section value, `consequential_tools` equal to `['shopify_orders']`, and the guidance item with `raise_effort: true`.
- [ ] **Step 2: Run the test to check it fails.** Run `cd agent && npx vitest run test/for-brain-agent.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement it** in `brainTrainFrom` and `readTrainSections`.
- [ ] **Step 4: Run the agent's whole test suite.** Run `cd agent && npm test`. Expected: PASS, including `brain.test.ts` and `preview.test.ts`.
- [ ] **Step 5: Commit.** Use the message `feat(agent): send agent settings and checked tools to the brain`.

### Task 3: Record which tools ran

**Files:**
- Modify: `agent/src/jobs/turn.ts` (`usesOf`)
- Test: `agent/test/turn.test.ts`

**Interfaces:**
- Consumes: Task 1 `USE_KINDS`, `TOOL_NAMES`.
- Produces: `usesOf(result)` adds `{ kind: 'tool', itemId }` per distinct tool in `result.tools`. A name in `TOOL_NAMES` is kept, and any other name becomes `call_linear`. The existing `GET /internal/accounts/:id/stats/tool` then answers through `itemStats` with no route change.

- [ ] **Step 1: Write the failing test.** A turn whose fake brain returns `tools: [{ name: 'propose_refund' }, { name: 'linear_search_issues' }, { name: 'propose_refund' }]` writes exactly two `agent.item_uses` rows of kind `tool`, with item ids `call_linear` and `propose_refund`.
- [ ] **Step 2: Run the test to check it fails.** Run `cd agent && npx vitest run test/turn.test.ts`. Expected: the new test FAILS.
- [ ] **Step 3: Implement it** in `usesOf`.
- [ ] **Step 4: Run the agent's whole test suite.** Run `cd agent && npm test`. Expected: PASS, including `uses.test.ts`.
- [ ] **Step 5: Commit.** Use the message `feat(agent): count tool runs per team`.

### Task 4: Copy Magpie's labels onto the conversation

**Files:**
- Modify: `agent/src/chatwoot.ts`, `agent/src/brain.ts`, `agent/src/jobs/turn.ts`
- Modify: every fake `AppClient` in `agent/test/` (search for `: AppClient`) to add the two new methods.
- Test: `agent/test/turn.test.ts`

**Interfaces:**
- Produces, in `chatwoot.ts`:
  - `AppClient.listConversationLabels(accountId, conversationId): Promise<string[]>` → `GET /api/v1/accounts/:a/conversations/:c/labels`, reading `payload`.
  - `AppClient.setConversationLabels(accountId, conversationId, labels: string[]): Promise<void>` → `POST` the same path with `{ labels }`. It replaces the whole list, so callers pass the merged one.
- Produces, in `brain.ts`: `BrainTurnResult.labels?: string[]`.
- Produces, in `turn.ts`: `applyLabels(deps, app, ids, labels: string[]): Promise<void>`.
  - It does nothing for an empty list.
  - It reads the current labels and writes the sorted union, but only when that adds something.
  - It records a step named `labels` with `{ added: string[] }`, or `{ error }` on failure. A failure never fails the turn, the same way `assignNamedTeam` handles one.
  - It's called after the brain step, in Draft and Auto mode, with `result.labels ?? []`.
  - `actOnRule` calls it with `[NEEDS_HUMAN]` for a `hand_off` rule, so code rules and the brain agree on why a chat was handed off.

- [ ] **Step 1: Write the failing tests.**
  - `adds the brain's labels`: the brain returns `labels: ['refund']`, and the fake app's conversation has `[]`. Expect one `setConversationLabels` call with `['refund']`.
  - `keeps labels a teammate added`: the fake app answers `listConversationLabels` with `['vip']`. Expect `['refund', 'vip']`.
  - `skips the write when nothing is new`: the conversation already has `['refund']`. Expect no `setConversationLabels` call.
  - `labels a rule hand-off`: a matching `hand_off` escalation rule. Expect `['needs-human']` to be written.
  - `a label failure never fails the turn`: `setConversationLabels` throws. The reply is still drafted, and a `labels` step holds the error.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd agent && npx vitest run test/turn.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the agent's whole test suite.** Run `cd agent && npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** Use the message `feat(agent): copy Magpie's labels onto inbox conversations`.

### Task 5: Rails lets the new fields and stats through

**Files:**
- Modify: `app/controllers/api/v1/accounts/ai_agents/train_sections_controller.rb`, `app/controllers/api/v1/accounts/ai_agents/stats_controller.rb`
- Test: `spec/requests/api/v1/accounts/ai_agent_train_spec.rb`, `spec/requests/api/v1/accounts/ai_agent_shell_spec.rb`

**Interfaces:**
- Produces: `SECTIONS` adds `agent tools`.
- Produces: `PERMITTED` changes:
  - `guidance` items add `:raise_effort, :review_tools`.
  - `'agent' => [:persona, :company_summary, :effort, :max_steps, :moderation, :message_review, :tool_review]`.
  - `'tools' => [{ consequential: [] }]`.
- Produces: `StatsController::KINDS` adds `tool`.

- [ ] **Step 1: Write the failing request specs.** Follow the files' existing stubbed-agent examples.
  - `PUT /train/agent` with every agent field sends the full value to the agent.
  - `PUT /train/tools` with `consequential: ['propose_refund']` sends it.
  - A guidance `PUT` keeps `raise_effort` and `review_tools`.
  - `GET /stats/tool` passes the agent's answer through.
- [ ] **Step 2: Run the specs to check they fail.** Run `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_train_spec.rb spec/requests/api/v1/accounts/ai_agent_shell_spec.rb`. Expected: the new examples FAIL with 404 or missing keys.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs and RuboCop** on both controllers. Expected: PASS and no offenses.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): permit agent and tools sections and tool stats`.

### Task 6: Account labels exist for everything Magpie applies

**Files:**
- Create: `app/services/magpie/label_definitions.rb`, `app/controllers/concerns/ai_agent_label_sync.rb`
- Modify: `app/controllers/api/v1/accounts/ai_agents/train_sections_controller.rb` (`publish`), `config/locales/en.yml`
- Test: `spec/services/magpie/label_definitions_spec.rb` (create), `spec/requests/api/v1/accounts/ai_agent_train_spec.rb`

**Interfaces:**
- Produces: `Magpie::LabelDefinitions.new(account).sync(guidance_items)`.
  - It creates a `Label` with `show_on_sidebar: true` and `description: I18n.t('magpie.ai_agent.label_description')` for `needs-human` and for each label of each enabled item, using `account.labels.find_or_create_by!(title:)`.
  - It never changes or deletes a label that already exists. That way a team's own color and description stay, and labels a policy dropped still read in old chats.
- Produces: `AiAgentLabelSync#sync_labels_after_publish(published)`.
  - On every publish it ensures `needs-human` exists.
  - When `published` includes `guidance`, it reads the live guidance through `train_client.train_section` and syncs its items, the same way `AiAgentAttributeSync` does.
- Produces: the `en.yml` key `magpie.ai_agent.label_description`, with the value "Magpie adds this label when one of its policies applies."

- [ ] **Step 1: Write the failing specs.**
  - Service: items `[{ 'enabled' => true, 'labels' => ['refund'] }, { 'enabled' => false, 'labels' => ['skip'] }]` create exactly `needs-human` and `refund`. An existing `refund` label with color `#ff0000` keeps it.
  - Request: publish with `published: ['guidance']` and a live guidance item labelled `vip` creates the `vip` label. Publish with `published: ['basics']` creates only `needs-human` and makes no guidance request.
- [ ] **Step 2: Run the specs to check they fail.** Run `bundle exec rspec spec/services/magpie/label_definitions_spec.rb spec/requests/api/v1/accounts/ai_agent_train_spec.rb`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs and RuboCop** on the new and changed Ruby files. Expected: PASS and no offenses.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): create inbox labels for Magpie's policies on publish`.

### Task 7: Brain Train model, the Magpie engine and its labels

**Files:**
- Modify: `brain/magpie_brain/train.py`, `brain/magpie_brain/engine.py`
- Test: `brain/tests/test_train.py`, `brain/tests/test_engine.py`

**Interfaces:**
- Produces, in `train.py`:
  - `ToolName` (a `Literal` of the seven names) and `NEEDS_HUMAN = "needs-human"`.
  - `AgentSettings(persona: str = "" (max 500), company_summary: str = "" (max 1000), effort: Literal['low','medium','high'] = 'low', max_steps: int = 6 (2..10), moderation: Literal['off','on'] = 'off', message_review: bool = False, tool_review: bool = False)`.
  - `Train` gains `agent: AgentSettings` (default factory) and `consequential_tools: list[ToolName] = ["propose_refund"]`.
  - `GuidanceLine` gains `raise_effort: bool = False` and `review_tools: bool = False`.
  - `identity_lines(train) -> list[str]`: fenced `Your persona: {persona}` and `About the company: {company_summary}`, each left out when empty. Both engines put these right after the name line.
  - `labels_for(train, guidance_ids: list[str], handed_off: bool) -> list[str]`: the sorted union of the named lines' labels, plus `NEEDS_HUMAN` when `handed_off`.
- Produces, in `engine.py`:
  - `run_reply` loops `request.train.agent.max_steps - 1` times. Delete `MAX_TOOL_ROUNDS` and update any test that imports it.
  - The response gains `"labels": labels_for(request.train, guidance, bool(log.handoff))`.
  - Effort, moderation, the reviews and `consequential_tools` add nothing on this engine. Its own fact check and tool guards already cover them, and changing the default engine's behavior would undo its 39/40 trial result.

- [ ] **Step 1: Write the failing tests.**

```python
def test_defaults_match_today():
    train = Train()
    assert train.agent.effort == "low" and train.agent.max_steps == 6
    assert train.agent.moderation == "off" and not train.agent.message_review and not train.agent.tool_review
    assert train.consequential_tools == ["propose_refund"]

def test_persona_and_summary_in_block():
    train = Train(agent=AgentSettings(persona="a calm expert", company_summary="We sell bikes."))
    block = team_block(train)
    assert "Your persona: a calm expert" in block and "About the company: We sell bikes." in block

def test_empty_persona_adds_nothing():
    assert "Your persona" not in team_block(Train())

def test_labels_for():
    train = Train(guidance=[GuidanceLine(id="a", category="other", title="T", text="X", labels=["refund", "vip"])])
    assert labels_for(train, ["a", "gone"], handed_off=True) == ["needs-human", "refund", "vip"]
```

  In `test_engine.py`, add:
  - `test_max_steps_caps_tool_rounds`: `max_steps=3` with a fake client that always calls a tool makes exactly 2 model calls.
  - `test_reply_returns_labels`: a reply naming `[G1]` returns that line's labels.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd brain && .venv/bin/python -m pytest -q tests/test_train.py tests/test_engine.py`. Expected: FAIL with an import error.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the brain's whole test suite.** Run `cd brain && .venv/bin/python -m pytest -q`. Expected: all pass.
- [ ] **Step 5: Commit.** Use the message `feat(brain): agent settings, checked tools and labels in the Train model`.

### Task 8: A Haiku moderator for agent replies

**Files:**
- Create: `brain/magpie_brain/parlant_moderation.py`
- Modify: `brain/magpie_brain/parlant_host.py`
- Test: `brain/tests/test_parlant_moderation.py` (create), `brain/tests/test_parlant_host.py`

**Interfaces:**
- Produces: `HaikuModerator(client: anthropic.AsyncAnthropic, model_name: str, usage_reporter: UsageReporter | None = None)`, a `p.ModerationService`.
  - `moderate_customer(context) -> p.ModerationCheck` makes one forced-tool call named `moderate`, with input `{flagged: bool, tags: list[ModerationTag]}`. Tags not in `ModerationTag` are dropped.
  - The text is fenced in `<message>` tags, so text it reads can't steer the check.
  - `moderate_agent` uses the base class default.
  - Usage is reported like `HaikuDecisionMaker.decide` does (`parlant_decide.py:182`).
  - An API error is left to raise. Parlant's loop catches it, logs a warning and sends the reply unchecked (`core/engines/compass/loop/base_loop.py:1597`).
- Produces, in `parlant_host.py`:
  - `production_models` adds `"moderation.agent": p.ModelConfig(returning(HaikuModerator(...)))` and `"moderation.customer": p.ModelConfig("null")`.
  - `ParlantHost.create` gains `moderator: p.ModerationService | None = None`. With `None`, both routes go to `"null"`.
  - `start()` hands the `UsageReporter` to a `HaikuModerator` the same way it does for the decider.
- Customer messages skip Parlant's moderation either way. We write history straight to the session store, and Parlant moderates customers only in `create_customer_message` (`core/app_modules/sessions.py:630`). Our masking and attack check already cover them.

- [ ] **Step 1: Write the failing tests.** Follow `tests/test_parlant_decide.py`'s fake Anthropic client.
  - `test_flags_and_keeps_known_tags`: the fake answers `{flagged: true, tags: ["violence", "spam"]}` and gets `ModerationCheck(flagged=True, tags=["violence"])`.
  - `test_reports_usage`: one `report_usage` call with the model name.
  - In `test_parlant_host.py`, `test_moderation_routes_resolve`: after `start()`, `container[ModelRouter].get_moderation_service(context=None, route=r)` returns a service for both routes.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd brain && .venv/bin/python -m pytest -q tests/test_parlant_moderation.py tests/test_parlant_host.py`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the brain's whole test suite.** Expected: all pass.
- [ ] **Step 5: Commit.** Use the message `feat(brain): Haiku moderation route for agent replies`.

### Task 9: Parlant agent settings and policy switches

**Files:**
- Modify: `brain/magpie_brain/parlant_agents.py`
- Test: `brain/tests/test_parlant_agents.py`

**Interfaces:**
- Consumes: Task 7 models, Task 8 routes.
- Produces:
  - `EFFORTS` and `MODERATION = {"off": p.Moderation.OFF, "on": p.Moderation.ON}`. Delete `MAX_STEPS`.
  - `_build` passes `effort`, `max_steps`, `moderation`, `message_review` and `tool_review` from `train.agent`. Output mode and the preamble setting stay as they are.
  - `agent_instructions` adds `identity_lines(train)` after the name line.
  - Guidance policies get `trigger_effort=p.Effort.HIGH if line.raise_effort else None` and `trigger_tool_review=line.review_tools`.
  - Escalation policies use the label `NEEDS_HUMAN`.
  - Core rules and team policies share one Parlant priority (`CORE_RULE_PRIORITY`, applied to every rule). Today core rules sit at 10 and team policies at 0 to 10, so Parlant marks nearly every team policy "outprioritized" and drops it. Team ranking on Parlant comes only from `overrides` links (`prioritize_over`). The numeric `priority` field stays in Train and the Magpie engine, and Parlant ignores it.

- [ ] **Step 1: Write the failing tests.**
  - `test_team_policies_share_core_priority`: a guidance line with `priority=0` and one with `priority=7` both get the same `priority` as a core rule, and a probe turn with every rule matching keeps the team policies active (none are listed as outprioritized). Reuse the setup in `/tmp/claude-0/s/172693465377/scratchpad/probe_i4/test_i4.py` if it still exists; otherwise build it from `RelationalResolver`.
  - Update `test_agent_settings_and_instructions` to read `max_steps == 6` from the default `Train`.
  - `test_agent_settings_come_from_train`: `agent=AgentSettings(effort="high", max_steps=4, moderation="on", message_review=True, tool_review=True, persona="calm")`. The stored agent has `Effort.HIGH`, `max_steps == 4`, `Moderation.ON`, both reviews `True`, and "Your persona: calm" in its instructions. The build doesn't raise, which proves the moderation routes resolve on `fake_host`.
  - `test_policy_switches`: a line with `raise_effort=True, review_tools=True` gives a rule with `trigger_effort == Effort.HIGH` and `tool_review is True`. A line without them gives `None` and `False`. Check the stored field names on `core/rules.py`'s `Rule`.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd brain && .venv/bin/python -m pytest -q tests/test_parlant_agents.py`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the brain's whole test suite.** Expected: all pass.
- [ ] **Step 5: Commit.** Use the message `feat(brain): Parlant effort, steps, moderation, reviews and policy switches from Train`.

### Task 10: Consequential twins of flagged tools

**Files:**
- Modify: `brain/magpie_brain/parlant_tools.py`
- Test: `brain/tests/test_parlant_tools.py`

Parlant sets `consequential` once, when `@p.tool` runs (`core/services/tools/plugins.py:534`), and every agent on the server shares one tool registry keyed by name (`plugins.py:709`). A per-team switch therefore needs a second entry with its own name. Each agent attaches one of the two, and Parlant's tool recaller only offers tools that the agent's own rules carry (`matching/tool_recaller.py`).

**Interfaces:**
- Produces:
  - `CHECKED_SUFFIX = "_checked"`.
  - `PLAIN_TOOLS: dict[str, ToolEntry]`, holding today's seven entries keyed by Magpie name.
  - `CHECKED_TOOLS: dict[str, ToolEntry]`, built as `p.tool(name=name + CHECKED_SUFFIX, consequential=True)(PLAIN_TOOLS[name].function)` for every name except `transfer_to_human`.
  - `attach_tools` picks `CHECKED_TOOLS[name]` when `name in train.consequential_tools`, otherwise `PLAIN_TOOLS[name]`. It still adds `start_procedure` only when the team has procedures.
  - The twin runs the same function, which calls `_run(context, "<magpie name>", ...)`, so `turn.tools_used`, proposals and stats keep the Magpie name.

- [ ] **Step 1: Write the failing tests.**
  - `test_flagged_tool_gets_checked_twin`: with `scripted_host`, `attach_tools` on `train(consequential_tools=["shopify_orders"])` attaches `shopify_orders_checked` and `propose_refund` (both found through `RuleToolAssociationStore` for the tools observation). It doesn't attach `shopify_orders` or `propose_refund_checked`.
  - `test_checked_twins_are_consequential`: every `CHECKED_TOOLS` entry has `tool.consequential is True`, every `PLAIN_TOOLS` entry is `False`, and `"transfer_to_human" not in CHECKED_TOOLS`.
  - `test_twin_records_magpie_name`: `await call(CHECKED_TOOLS["propose_refund"], charge_id=...)` records `propose_refund` in `turn.tools_used`.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd brain && .venv/bin/python -m pytest -q tests/test_parlant_tools.py`. Expected: FAIL.
- [ ] **Step 3: Implement it.** Keep the module-level tool names, so existing tests still import them.
- [ ] **Step 4: Run the brain's whole test suite.** Expected: all pass.
- [ ] **Step 5: Commit.** Use the message `feat(brain): checked twins for tools a team marks as moving money or data`.

### Task 11: Parlant turns return their labels

**Files:**
- Modify: `brain/magpie_brain/parlant_engine.py`
- Test: `brain/tests/test_parlant_engine.py`

**Interfaces:**
- Produces: `_engine_turn` returns `(replies, usage, labels: set[str])`, reading `(await store.read_session(session.id)).labels` before the session is deleted. The response gains `"labels": sorted(labels | ({NEEDS_HUMAN} if turn.handoff else set()))`.

- [ ] **Step 1: Write the failing tests.**
  - `RESPONSE_KEYS` gains `"labels"`.
  - `test_matched_rule_label_reaches_response`: the scripted ranker matches a guidance line with `labels=["refund"]`, and `out["labels"] == ["refund"]`. Follow the `ranker` pattern in `parlant_fakes.fake_host`.
  - `test_handoff_adds_needs_human`: extend `test_handoff_tool_sets_handoff_and_note` to assert `"needs-human" in out["labels"]`.
- [ ] **Step 2: Run the tests to check they fail.** Run `cd brain && .venv/bin/python -m pytest -q tests/test_parlant_engine.py`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the brain's whole test suite.** Expected: all pass.
- [ ] **Step 5: Commit.** Use the message `feat(brain): return Parlant session labels with each reply`.

### Task 12: Nav, routes, constants and copy for Agent and Tools

**Files:**
- Modify: `aiAgent/components/AgentNav.vue`, `aiAgent/aiAgent.routes.js`, `aiAgent/constants/limits.js`, `aiAgent/constants/trainSections.js`, `aiAgent/AgentLayout.vue` (`PAGE_OF_SECTION`), `aiAgent/pages/GetStarted.vue` (the `tone` step), `aiAgent/pages/Versions.vue` (comment), `en/aiAgent.json`
- Create: `aiAgent/constants/agentSettings.js`, `aiAgent/constants/tools.js`, and the stubs `aiAgent/pages/Agent.vue` and `aiAgent/pages/Tools.vue`, each showing only its `AgentPageHeader` title.
- Test: `aiAgent/specs/AgentNav.spec.js`, `aiAgent/specs/aiAgent.routes.spec.js`, `aiAgent/specs/GetStarted.spec.js`

(`aiAgent/` is `app/javascript/dashboard/routes/dashboard/aiAgent/`, and `en/` is `app/javascript/dashboard/i18n/locale/en/`.)

**Interfaces:**
- Produces: the routes and nav items in Global Constraints.
- Produces: `TRAIN_SECTIONS` gains `agent: { key: 'AGENT', icon: 'i-lucide-bot' }` and `tools: { key: 'TOOLS', icon: 'i-lucide-wrench' }`. `basics` moves to `{ key: 'AGENT', icon: 'i-lucide-bot' }`, and `PAGE_OF_SECTION.basics` becomes `'agent'`. The Get started `tone` step opens `ai_agent_agent`.
- Produces, in `limits.js`: `MAX_PERSONA=500`, `MAX_COMPANY_SUMMARY=1000`, `MIN_STEPS=2`, `MAX_AGENT_STEPS=10`.
- Produces, in `agentSettings.js`:
  - `EFFORTS = ['low', 'medium', 'high']`.
  - `COSTS` from Global Constraints.
  - `AGENT_MODELS`, a list of `{ job, model }` that mirrors `parlant_host.py`: `REPLIES` → "Claude Sonnet 5.5", `RULES` → "Claude Haiku 5.5" (matching, reviews, moderation), `FACT_CHECK` → "Claude Haiku 5.5", `SEARCH` → "Voyage 3.5". Model names are product names and stay out of i18n.
- Produces, in `tools.js`: `TOOLS`, one `{ name, icon, source: 'built_in'|'app'|'mcp', app?: 'stripe'|'shopify'|'linear', locked?: true, stepTool?: StepTool }` per `ToolName`, in `TOOL_NAMES` order. `transfer_to_human` is `locked`. `stepTool` links a tool to procedure steps: `stripe` for the two Stripe tools, `shopify`, `linear`.

- [ ] **Step 1: Write the failing specs.** In `AgentNav.spec.js`, assert:
  - The top links are Get started, then Agent.
  - The Train group lists, in order, Content, Data, Policies, Observations, Saved replies, Glossary, Tools, Attributes, Escalation and Procedures.
  - The unpublished dot shows on Agent when `basics` or `agent` is unpublished.

  In `aiAgent.routes.spec.js`, assert both new route names resolve. In `GetStarted.spec.js`, assert the `tone` step opens `ai_agent_agent`.
- [ ] **Step 2: Run the specs to check they fail.** Run `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/AgentNav.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/aiAgent.routes.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/GetStarted.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.** Add the nav names, page titles and intros:
  - Agent: "Who Magpie is and how carefully it works before it answers."
  - Tools: "Actions Magpie can take in a chat. Turn on a check for any tool that moves money or changes data."
- [ ] **Step 4: Run the specs and ESLint** on the changed files. Expected: PASS and clean.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): nav and routes for the Agent and Tools pages`.

### Task 13: Agent page, Instructions and Behavior

**Files:**
- Modify: `aiAgent/pages/Agent.vue`, `aiAgent/pages/Guidance.vue` (remove `GuidanceBasics` and the `basics` section), `aiAgent/components/PolicyChips.vue` (use `LevelMeter`), `en/aiAgent.json`
- Create: `aiAgent/components/LevelMeter.vue`, `aiAgent/components/AgentBehavior.vue`
- Test: `aiAgent/specs/Agent.spec.js` (create), `aiAgent/specs/Guidance.spec.js`, `aiAgent/specs/PolicyChips.spec.js`

**Interfaces:**
- Produces: `LevelMeter`, props `level: 1|2|3` and `label: String`. It draws three bars, fills `level` of them, and sets `aria-label`. `PolicyChips` renders weight with it, keeping the same output.
- Produces: the Agent page loads `useTrainSection('basics')` and `useTrainSection('agent')`.
  - The Instructions card (`i-lucide-message-square-text`) holds `GuidanceBasics`, then a Persona textarea (counter out of 500) and a Company summary textarea (counter out of 1,000). Both save on blur.
  - `AgentBehavior` takes the prop `agent` and emits `change(partial)`. It shows effort as three choices, each with a `LevelMeter` and a one-line hint. Max steps is a number input clamped to 2..10.
- Copy:
  - Effort hints:
    - Low: "Fast and low cost. Right for most teams."
    - Medium: "Checks your policies more closely."
    - High: "Gives every important policy its own check."
  - Max steps hint: "The most lookups and actions Magpie can take before it answers."
  - Persona hint: "How Magpie should come across, such as a calm, patient expert."

- [ ] **Step 1: Write the failing specs.** Mount `Agent.vue` with a mocked `useTrainSection`, following `Guidance.spec.js`. Assert:
  - Picking High saves `{ ...agent, effort: 'high' }`.
  - Typing 12 in Max steps saves `max_steps: 10`.
  - A persona typed and blurred saves `persona`.
  - Changing the name saves through `basics`.
  - The Medium and High choices show "About $0.0005 more a turn" and "About $0.002 more a turn".

  In `Guidance.spec.js`, assert the page no longer renders the name field.
- [ ] **Step 2: Run the specs to check they fail.** Run `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Agent.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/Guidance.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs, `PolicyChips.spec.js` and ESLint.** Expected: PASS and clean.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): Agent page with instructions and behavior`.

### Task 14: Agent page, Safety and Models

**Files:**
- Create: `aiAgent/components/AgentSafety.vue`, `aiAgent/components/AgentModels.vue`
- Modify: `aiAgent/pages/Agent.vue`, `en/aiAgent.json`
- Test: `aiAgent/specs/Agent.spec.js`

**Interfaces:**
- Produces: `AgentSafety` takes the prop `agent` and emits `change(partial)`. It has three rows, each with a `components-next` `Switch`, a one-line description and its cost from `COSTS`:
  - Moderation (`moderation: 'on'|'off'`): "Checks each reply for harmful content before it's sent."
  - Message review: "A second look at each reply before it's sent, to catch anything that breaks your policies."
  - Tool review: "A second look before Magpie runs any tool. Tools you mark on the Tools page are always checked."
- Produces: `AgentModels`, a read-only list of `AGENT_MODELS` with an `i-lucide-cpu` header and the note "MagpieReply picks these models. You don't need to change them."

- [ ] **Step 1: Write the failing specs.**
  - Switching Moderation on saves `moderation: 'on'`.
  - Switching Message review on saves `message_review: true`.
  - The Tool review row shows "About $0.001 more a turn".
  - Models lists four rows and has no inputs.
- [ ] **Step 2: Run the specs to check they fail.** Run `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Agent.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs and ESLint.** Expected: PASS and clean.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): Safety and Models cards on the Agent page`.

### Task 15: Tools page

**Files:**
- Modify: `aiAgent/pages/Tools.vue`, `en/aiAgent.json`
- Test: `aiAgent/specs/Tools.spec.js` (create)

**Interfaces:**
- Consumes: `TOOLS`, `useTrainSection('tools')`, `useTrainSection('procedures')`, `useItemStats('tool')`, `ItemStats`.
- Produces: one card per `TOOLS` entry showing:
  - Its icon, name and what it does (i18n `AI_AGENT.TOOLS.ITEMS.<NAME>.{TITLE,BODY}`).
  - Its source chip ("Built in", "App" or "MCP").
  - For app tools, a link to the Data page reading "Needs {app} connected on the Data page".
  - "Used in": "Every chat" for all tools except `start_procedure`, which shows "Chats where a procedure applies". After that come the titles of the enabled procedures that have a step with the tool's `stepTool`.
  - `ItemStats` for the tool.
  - A `Switch` labelled "Moves money or changes data", bound to `consequential`. Its hint is "Magpie confirms with the customer and runs a second check before using it. About $0.001 more each time it runs."
- `transfer_to_human` shows the switch disabled, with "Handing a chat to a person never waits for a check, so customers always reach someone."

- [ ] **Step 1: Write the failing specs.**
  - Seven cards render in `TOOLS` order.
  - Refunds shows the switch on with the default section.
  - Turning on Shopify orders saves `{ consequential: ['propose_refund', 'shopify_orders'] }`.
  - Turning off Refunds saves `{ consequential: [] }`.
  - The hand-off switch is disabled.
  - A procedure with a `stripe` tool step titled "Refund flow" shows under both Stripe tools.
  - `ItemStats` gets `statFor('propose_refund')`.
- [ ] **Step 2: Run the specs to check they fail.** Run `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Tools.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs and ESLint.** Expected: PASS and clean.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): Tools page with the moves-money switch`.

### Task 16: Policy switches in the side panel

**Files:**
- Modify: `aiAgent/components/GuidanceEditor.vue`, `aiAgent/components/PolicyChips.vue`, `aiAgent/pages/Guidance.vue`, `en/aiAgent.json`
- Test: `aiAgent/specs/Guidance.spec.js`, `aiAgent/specs/PolicyChips.spec.js`

**Interfaces:**
- Produces: two switches in the editor, after Priority:
  - "Raise effort when this applies" → `raise_effort`, with the hint "Magpie thinks harder in chats where this policy applies. About $0.001 more on those turns."
  - "Check twice before acting" → `review_tools`, with the hint "Magpie runs a second check before any tool it uses in these chats."
- Produces: the "Delete this policy?" dialog in `aiAgent/pages/Guidance.vue` lists policies that have a "needs" link to the one being deleted and have no When and no observations of their own. It warns "These policies will apply in every chat once this one is gone." and offers a "Turn them off too" checkbox, checked by default, which saves them with `enabled: false` in the same save.
- Produces: `PolicyChips` adds `i-lucide-gauge` when `raise_effort` and `i-lucide-shield-check` when `review_tools`, each with an i18n title.

- [ ] **Step 1: Write the failing specs.**
  - Opening an older item shows both switches off.
  - Turning both on and saving sends `raise_effort: true, review_tools: true`.
  - The card shows both chips.
  - Deleting a policy that another policy (no When, no observations) `needs` shows the warning and, with the box checked, saves that dependent with `enabled: false` and no link to the deleted id.
- [ ] **Step 2: Run the specs to check they fail.** Run `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Guidance.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/PolicyChips.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Run the specs and ESLint.** Expected: PASS and clean.
- [ ] **Step 5: Commit.** Use the message `feat(ai-agent): raise effort and check twice on policies`.

### Task 17: End-to-end check and docs

**Files:**
- Modify: `agent/test/train-routes.test.ts`
- Modify: `docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md`. Add short "Agent" and "Tools" sections that point to this plan, and say which settings wait for the Parlant engine.

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write the route test.** `PUT` drafts for `agent` and `tools` and a guidance draft with both switches, then publish and read `trainForBrain(db, team, 'live')`. Assert `agent`, `consequential_tools` and the switches arrive. Assert that a team with no `agent` or `tools` rows publishes and gets the defaults.
- [ ] **Step 2: Run it.** Run `cd agent && npx vitest run test/train-routes.test.ts`. Expected: it passes once Tasks 1 and 2 are in. If it fails, fix the cause in the owning file.
- [ ] **Step 3: Run every suite.**
  - `cd agent && npm test`.
  - `cd brain && .venv/bin/python -m pytest -q`.
  - `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`.
  - `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_train_spec.rb spec/requests/api/v1/accounts/ai_agent_shell_spec.rb spec/services/magpie/label_definitions_spec.rb`.
  - Expected: all PASS.
- [ ] **Step 4: Update the spec doc.**
- [ ] **Step 5: Commit.** Use the message `test(ai-agent): publish path for agent and tools sections`.

## Left for later sub-plans

- **Reply style (word by word) and "Say 'One moment' before lookups".** The brain answers each turn in one HTTP response, and the agent service posts the reply after the turn ends. Streaming and preambles would reach the customer at the same moment as the answer, so they wait for a live path from brain to agent service to Chatwoot. That path is the fork plan's open Phase 1 item. Until then `output_mode` stays `BLOCK` and preambles stay `discourage()`.
- **Moderation "Auto".** Parlant's `AUTO` runs a checkpoint only when its route resolves. Now that both routes always resolve, Auto would behave exactly like On, so the page offers On and Off.
- **Tools a policy unlocks (rule-scoped lookups).** Every tool still rides the one always-on observation. Gating a tool behind a policy makes it depend on that policy matching. At Low effort, Parlant gives tool-carrying rules no model check (`core/engines/compass/matcher.py:803`), so lookups would hang on embedding recall. This needs its own plan with trial numbers.
- **Showing which engine is live on the Agent page.** The brain's `/healthz` already reports `engine`. Until Parlant is the default, effort, moderation, reviews and checked tools have no effect.
- **Labels in Preview and the turn view** (sub-plan C).
- **Rule groups from guidance categories** (carried over from sub-plan A).

## Monthly bill

Prices marked "check" were not confirmed on the vendor's own page. Haiku prices come from `brain/magpie_brain/engine.py` `PRICES` ($0.10 in, $0.50 out per million tokens, check). Turn volume is the fork plan's 2,500 turns a team a month: 125,000 at Beta and 1.25 million at Growth. Every line is $0 while `ENGINE=magpie` is the default. The numbers below apply once Parlant is the default.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Screens, Train sections, label writes (one Chatwoot call on turns that add a label) | $0 (same servers and database) | $0 |
| Tool review on checked tools, on by default for refunds: about 5% of turns, about 8,000 tokens in and 400 out on Haiku, about $0.001 each (check) | ~$6 (check) | ~$63 (check) |
| Message review, off by default: about $0.001 a turn (check) | $0 by default, ~$125 if every team turns it on (check) | $0 by default, ~$1,250 if every team turns it on (check) |
| Moderation, off by default: about 1,500 tokens in on Haiku, about $0.0002 a turn (check) | $0 by default, ~$25 if every team turns it on (check) | $0 by default, ~$250 if every team turns it on (check) |
| Effort Medium or High, Low by default: about $0.0005 or $0.002 more a turn (check) | $0 by default, ~$250 if every team picks High (check) | $0 by default, ~$2,500 if every team picks High (check) |
| **Added with default settings** | **about $6 a month** | **about $63 a month** |

The master plan priced a tool review at $0.01, but its totals (~$6 and ~$60) only work out at about $0.001 a call. This bill keeps the totals and uses the lower unit price, which matches today's Haiku prices.
