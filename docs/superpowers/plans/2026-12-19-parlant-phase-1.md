# Parlant Phase 1: Fork and Run Behind Our API — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The brain can answer `/magpie/reply` with a forked Parlant 4.0.9 engine running in the same process, switched on by `ENGINE=parlant`, with the same request and response as today.

**Architecture:** Parlant's source is vendored into `brain/parlant/` and installed as a package. A `ParlantHost` starts one Parlant server inside the brain process at startup (never binding Parlant's own API port). Each team becomes one Parlant agent, built from the request's Train settings and rebuilt when they change. Each `/magpie/reply` call writes the conversation into a fresh Parlant session, runs one engine turn, and maps the events back to today's response shape. Our own fact-check review still runs once after the turn. `ENGINE=magpie` (the default) keeps today's engine, so merging changes nothing in production.

**Tech Stack:** Python 3.12, FastAPI, Parlant 4.0.9 (vendored, Apache-2.0), anthropic 2.6.0, pytest + pytest-asyncio.

**Spec:** `docs/superpowers/plans/2026-12-19-parlant-fork.md` (master plan, Phase 1 and "The speed gate"). Engine facts: `/tmp/claude-0/s/172693465377/scratchpad/parlant-internals.md` is scratch, so its key facts are copied into this plan's "Parlant facts" section.

## Global Constraints

- Parlant source: tag `v4.0.9`, commit `81f79b7bb4df47569cb70d429bbe5c32d2631925`, from `https://github.com/emcie-co/parlant`. Keep its `LICENSE` and add a `NOTICE` naming Parlant (Emcie Co.) and saying the files under `brain/parlant/src/parlant` are modified by MagpieReply where marked. Mark every changed Parlant file with a `# MagpieReply:` comment at the change.
- `/magpie/reply` request (`ReplyRequest`) and response keys stay exactly as `brain/magpie_brain/engine.py` `run_reply` returns them: `reply, sources, guidance, check, handoff_note, guard, masked_messages, tools, proposals, handoff, procedure, verification_email, seconds, cost_usd, tokens`.
- `ENGINE` env var: `magpie` (default) or `parlant`. Anything else fails `load_config` with `ENGINE must be magpie or parlant`.
- Models: `react` → `claude-sonnet-5-5` pinned with no effort qualifiers (a mid-turn model switch would replay Haiku's thinking blocks to Sonnet). `matching.*`, `review.*`, `indexing`, `compaction` → `claude-haiku-5-5`. Embeddings → our Voyage (`voyage_embedder` in `knowledge.py`). Tokenizer → a local estimator (Anthropic's makes a network call per count).
- Parlant's API port is never bound. Its tool server binds only `127.0.0.1` on `PARLANT_TOOL_PORT` (default `8818`).
- `PARLANT_HOME` = `$DATA_DIR/parlant`, set before `parlant.sdk` is imported.
- Identity always comes from the request (`customer.email`, `customer.verified`), never from model arguments. Tools read it from session metadata.
- Preview requests (`preview: true`) never propose, send or write; they describe (`_as_preview` in `engine.py`).
- PII masking (Presidio) runs on the history before Parlant sees it, same as today.
- Dollar prices come from `PRICES` in `engine.py`. Unknown models count as `$0` and log one warning.
- Code style per repo CLAUDE.md: readable multiline functions, no new dependencies beyond Parlant's own, no `Thread.new`-style threads.
- Commits: Conventional Commits (`feat(brain): ...`), no mention of Claude in the subject or body, ending with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01M8mVGnNYzvpTrB1LqNbYXV`.

## Parlant facts (verified on 4.0.9 with fakes)

- Start in-process: `server = p.Server(models=..., session_store="transient", customer_store="transient", hot_reload=False, diagnostic_reports=False, tool_service_port=PORT, configure_container=fn)`; `await server.__aenter__()`. After declaring agents/rules/tools: `await server._process_indexing_enrichment(); await server._process_training(); await server._setup_retrievers(); server._finished_setup = True`. Never call `__aexit__` normally (that starts uvicorn); shut down by passing an exception into `__aexit__`.
- Agents and policies can be added after start; rerun `_process_indexing_enrichment()` after adding them. Calling `_setup_retrievers()` again re-registers earlier retrievers (a probe saw one turn run the search three times), so our retriever is registered once and dispatches by team.
- One turn: write history with `container[SessionStore].create_event(session_id, source=EventSource.CUSTOMER|AI_AGENT, kind=EventKind.MESSAGE, trace_id="history", data={"message": text, "participant": {"id": ..., "display_name": ...}})`. Then `p.Server._current_server_var.set(server)` (required in request tasks), and inside `with tracer.fresh_trace("turn"):` run `await container[CompassEngine].process(Context(session_id, agent_id), event_emitter=await container[EventEmitterFactory].create_event_emitter(emitting_agent_id=agent_id, session_id=session_id))`. Read events with `store.list_events(session_id=..., trace_id=tracer.trace_id)`: `EventKind.MESSAGE` from `AI_AGENT` is the reply; `EventKind.TOOL` has `data["tool_calls"][i] = {tool_id, arguments, result{data, control, ...}}`.
- Usage: `container[UsageReporter].add_listener(fn(trace_id, "provider:model", UsageInfo))`; `UsageInfo` has `input_tokens, output_tokens, cached_input_tokens`.
- Hidden latency to turn off with a `CompassOptimizationPolicy` subclass bound in `configure_container`: `get_process_delay → 0`, `get_hedge_timeout → None`, `get_min_prefill_fan_out → 0`.
- Tools: `@p.tool` async functions returning `p.ToolResult(data, control=None)`; read identity with `p.Session.current.metadata` / `p.Customer.current`. Handoff = `control={"mode": "manual"}`. Tools attach to rules (`create_policy(tools=[...])`).
- Rules: `agent.create_policy(content, title, tools, weight, priority, labels, evaluation_func, ...)`; `p.MATCH_ALWAYS` makes a rule always on with no LLM call. `agent.create_term(name, description, synonyms)`. Procedures are a mermaid `flowchart` inside policy content.
- Matching with Anthropic: one Haiku call per ranked rule (no batched "decision model" for Anthropic). Batching = a `DecisionMaker` on route `matching.rank[capability=decision]` (`parlant/core/nlp/decision.py`; OpenAI's at `adapters/nlp/openai_service.py:943` is the model to copy).
- Message review's rewrite loop is not a single pass; Phase 1 leaves Parlant's `message_review` off and keeps our own `review_reply` after the turn.
- Offline Parlant tests (416 pass, no network): see Task 1 Step 4.

## Review Focus

1. Two teams with different Train settings in one brain: a reply for team A must never use team B's rules, tools, articles or name.
2. A customer who is not verified asks about charges: no Stripe or Shopify call runs, whatever the model passes as arguments.
3. A turn where Parlant errors or times out (Anthropic 5xx): `/magpie/reply` returns a 502-style error the agent already handles, and the next turn works.
4. Many concurrent turns (10 at once, same team): each gets its own session and reply; no events leak between them.
5. Train settings change between two turns (publish): the second turn uses the new rules.

---

### Task 1: Vendor Parlant and install it in the brain image

**Files:**
- Create: `brain/parlant/` (copy of `src/parlant`, `pyproject.toml`, `LICENSE`, `CHANGELOG.md` from the tag), `brain/parlant/NOTICE`, `brain/parlant/UPSTREAM.md`
- Modify: `brain/requirements.txt`, `brain/Dockerfile`, `.github/workflows/brain.yml` (if it installs requirements)
- Test: `brain/tests/test_parlant_vendor.py`

Source: `git clone --depth 1 --branch v4.0.9 https://github.com/emcie-co/parlant.git` (a copy already sits at `/tmp/claude-0/s/172693465377/scratchpad/pl/parlant`; check its HEAD is the commit above). Leave out `tests/`, `docs/`, `examples/`, `widget/`, `scripts/`, `__pycache__`. `src/parlant/api/chat/` is a 50 MB bundled web UI: leave it out if nothing imports it at runtime on our path (check with the import test below); if something does, keep only what is imported.

- [ ] **Step 1: Write the failing test** `test_parlant_imports_offline`: `import parlant.sdk as p`; assert `p.Server`, `p.tool`, `p.ToolResult`, `p.MATCH_ALWAYS` exist and `importlib.metadata.version("parlant") == "4.0.9"`.
- [ ] **Step 2: Run** `cd brain && pytest tests/test_parlant_vendor.py -q` → FAIL (no module).
- [ ] **Step 3: Vendor and install.** Copy the files. Add `./parlant[anthropic]` to `brain/requirements.txt` (pip installs a local path). Write `UPSTREAM.md`: the tag, commit, what was left out, and how to pull a new release (diff the tag range into `brain/parlant`, rerun the offline tests and the trial). In the Dockerfile copy `parlant/` before `pip install`. Install into the dev environment with `pip install -r requirements-dev.txt`.
- [ ] **Step 4: Run** the new test plus Parlant's offline subset from the vendored copy's original repo to confirm the copy is intact: in `/tmp/claude-0/s/172693465377/scratchpad/pl/parlant`, `GEMINI_API_KEY=dummy HTTPS_PROXY=http://127.0.0.1:9 PARLANT_HOME=$(mktemp -d) PYTHONPATH=<brain/parlant/src>:$PWD /tmp/claude-0/s/172693465377/scratchpad/plvenv/bin/python -m pytest -p no:cacheprovider -q -m "not slow" tests/core/stable/nlp tests/adapters/nlp/test_anthropic_service.py tests/adapters/nlp/test_model_routing.py tests/core/stable/engines/compass/test_optimization_policy.py tests/core/stable/engines/compass/loop tests/core/nlp/test_react.py` → about 400 passed. Then the whole brain suite: `cd brain && pytest -q` → all pass (115 passed, 1 skipped before this work, plus the new test).
- [ ] **Step 5: Check the image builds**: `docker build -f brain/Dockerfile brain` if Docker is available; otherwise note it in the report.
- [ ] **Step 6: Commit** `feat(brain): vendor Parlant 4.0.9`.

### Task 2: ParlantHost — start Parlant inside the brain

**Files:**
- Create: `brain/magpie_brain/parlant_host.py`
- Modify: `brain/magpie_brain/config.py` (fields `engine: str`, `parlant_tool_port: int`)
- Test: `brain/tests/test_parlant_host.py`, `brain/tests/test_config.py` (add cases if the file exists; create it if not)

**Interfaces:**
- Produces: `class ParlantHost` with `async def start(self) -> None`, `async def stop(self) -> None`, `server: p.Server` and `container` properties, and `@classmethod def create(cls, *, data_dir: Path, tool_port: int, react: ModelProvider, small: ModelProvider, embedder: Embedder, tokenizer: EstimatingTokenizer) -> ParlantHost`. `ModelProvider` is the async callable Parlant's `ModelConfig` takes. `def production_models(api_key_env="ANTHROPIC_API_KEY") -> dict` builds the route map from the Global Constraints. `class VoyageEmbedder(Embedder)` wraps `knowledge.voyage_embedder` (`id="voyage-3.5"`, `dimensions=1024`; confirm the dimension from `knowledge.py`'s model). `class FastPolicy(CompassOptimizationPolicy)` as in the facts.
- `PARLANT_HOME` is set in `parlant_host.py` before its first `import parlant.sdk`, from `DATA_DIR`.

- [ ] **Step 1: Failing tests:**
  - `test_load_config_engine_defaults_to_magpie`, `test_load_config_rejects_unknown_engine` (message `ENGINE must be magpie or parlant`), `test_load_config_reads_parlant_tool_port` (default 8818).
  - `test_host_starts_without_binding_api_port`: start with fake react/embedder/tokenizer (reuse the probe's `FakeReact`/`FakeEmb` from `/tmp/claude-0/s/172693465377/scratchpad/probe/turn.py`, moved into `brain/tests/parlant_fakes.py`), assert a socket connect to Parlant's API port fails and the tool port listens on 127.0.0.1, then `stop()`; assert the tool port is closed after.
  - `test_fast_policy_has_no_delays`: `get_process_delay(3) == 0`, `get_hedge_timeout("react") is None`.
  - `test_production_routes_pin_react_to_sonnet`: the `react` key resolves to `claude-sonnet-5-5`; `matching.*` and `review.*` to `claude-haiku-5-5`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** per the facts. Use a free port in tests.
- [ ] **Step 4: Run** `pytest tests/test_parlant_host.py tests/test_config.py -q` → PASS, and the full suite.
- [ ] **Step 5: Commit** `feat(brain): start Parlant inside the brain`.

### Task 3: Team agents built from Train settings

**Files:**
- Create: `brain/magpie_brain/parlant_agents.py`
- Test: `brain/tests/test_parlant_agents.py`

**Interfaces:**
- Consumes: `ParlantHost` (Task 2); `Train`, `GuidanceLine`, `ProcedureModel`, `procedure_steps`, `TONE_LINES`, `LENGTH_LINES` from `train.py`; `INSTRUCTIONS`, `RULES`, `CHAT_STYLE`, `EMAIL_STYLE` from `engine.py`.
- Produces: `class TeamAgents` with `async def agent_for(self, team_id: str, train: Train, channel: Literal["chat","email"]) -> AgentHandle`. `AgentHandle` has `agent_id: str` and `guidance_ids: dict[str, str]` (Parlant policy id → the team's `GuidanceLine.id`). Agent id = `f"{team_id}:{channel}:{train_hash[:12]}"`, where `train_hash` is sha256 of `train.model_dump_json()`. Build once per id; an `asyncio.Lock` per id stops double builds. Keep at most 500 agents; past that, forget the least recently used (Parlant keeps it in memory, which is acceptable for Phase 1; note it in the report).
- Mapping:
  - Agent `instructions` = `INSTRUCTIONS` + channel style + `team_block`-style name, tone and length lines (fenced the same way as `team_block`), minus the "Sources:" instruction (sources come from the retriever in Task 5).
  - Each of the 9 numbered `RULES` → one policy, `evaluation_func=p.MATCH_ALWAYS`, `priority=10`, `title` set (so startup makes no title call).
  - Each `GuidanceLine` → one policy, content = `f"{line.title}: {line.text}"` fenced, `title=line.title`, `weight=p.Weight.MEDIUM`, `priority=0`.
  - Each escalation line → one policy whose content tells the agent to call `transfer_to_human` when it applies, `labels=["needs-human"]`, `weight=p.Weight.HIGH`.
  - Each procedure → one policy with `title=procedure.title`, content = its "when" plus a mermaid `flowchart TD` built from its steps (nodes from `_step_line`, condition steps as `{}` decisions with `then`/`otherwise` edges), `weight=p.Weight.HIGH`. The `start_procedure` tool stays attached (Task 4) so `procedure` in the response still works.
  - Agent settings: `output_mode=BLOCK`, `effort=LOW`, `moderation=OFF`, `message_review=False`, `tool_review=False`, `preamble_config=PreambleConfiguration.discourage()`, `max_steps=6` (today's `MAX_TOOL_ROUNDS` is 5 plus the reply).
  - After building, call `_process_indexing_enrichment()` once.

- [ ] **Step 1: Failing tests** (Parlant started with fakes; assert by reading back the agent's rules through the SDK or the container's stores):
  - `test_same_train_reuses_agent` (same id, built once), `test_changed_train_builds_new_agent`, `test_teams_get_separate_agents`.
  - `test_core_rules_are_always_on` (9 policies, all `MATCH_ALWAYS`, priority 10).
  - `test_guidance_lines_become_policies` (titles and the id map).
  - `test_escalation_lines_hand_off` (label `needs-human`).
  - `test_procedure_becomes_flowchart` (content has `flowchart TD`, the condition text and both branches).
  - `test_team_text_cannot_close_fence` (a guidance line containing `</team_instructions>` loses its angle brackets).
  - `test_concurrent_agent_for_builds_once` (10 concurrent calls → one build).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS plus full suite.
- [ ] **Step 5: Commit** `feat(brain): build a Parlant agent from each team's Train settings`.

### Task 4: Tools with locked identity

**Files:**
- Create: `brain/magpie_brain/parlant_tools.py`
- Test: `brain/tests/test_parlant_tools.py`

**Interfaces:**
- Consumes: `_run_tool`, `_as_preview`, `_shopify_orders`, `EMAIL` from `engine.py`; `stripe_for`, `shopify_for`, `team_data_tools`, `ReadOnlyTools` from `apps.py`; `procedure_steps` from `train.py`.
- Produces: `class TurnContext` (dataclass: `request: ReplyRequest`, `stripe`, `shopify`, `team_tools: list[ReadOnlyTools]`, `outputs: list[dict]` (tool name + output, in order), `tools_used`, `proposals`, `handoff`, `procedure`, `verification_email`). `TURNS: dict[str, TurnContext]` keyed by Parlant session id, set by the turn runner (Task 6) and removed after the turn. Parlant tools: `list_recent_charges`, `propose_refund(charge_id: str)`, `shopify_orders`, `send_verification_code(email: str)`, `transfer_to_human(reason: str, team: str | None = None)`, `start_procedure(procedure_id: str)`, and one `call_linear(name: str, arguments: dict)` tool that runs only names the team's `ReadOnlyTools` own. Each tool looks up `TURNS[p.Session.current.id]`, calls the same logic `run_reply` uses today (record into `TurnContext` exactly as `run_reply` does: refused, preview/would, proposals, first handoff stands, first procedure stands), applies `_as_preview` in preview, and returns `p.ToolResult(data=output, control={"mode": "manual"} if output.get("handoff") else None)`.
- `def attach_tools(agent, handle, train) -> None` (called from Task 3's build): attaches charge, Shopify, verification and Linear tools to an always-on observation "The customer asks about their account, charges, orders or a known problem"; `transfer_to_human` to the core rules and every escalation policy; `start_procedure` to every procedure policy. The tool checks inside decide what is allowed, so a tool offered on a turn where it isn't allowed refuses with the same `say` text as today.

- [ ] **Step 1: Failing tests** (call the tool functions directly with a `TurnContext` registered under a fake session id; patch `p.Session.current` the way the SDK exposes it, or run inside a real fake-Parlant turn if patching is not possible):
  - `test_unverified_customer_gets_no_charges` (`error == "not_verified"`, Stripe fixture never called).
  - `test_model_email_is_ignored_for_shopify`.
  - `test_duplicate_refund_proposal_matches_today` (same output as `_run_tool` for the fixture's duplicate).
  - `test_preview_describes_refund` (`preview: True`, `would`, no proposal recorded).
  - `test_handoff_sets_manual_mode_and_first_handoff_stands`.
  - `test_start_procedure_records_first_procedure`.
  - `test_linear_refuses_unknown_tool_name`.
- [ ] **Step 2–4:** fail, implement, pass + full suite.
- [ ] **Step 5: Commit** `feat(brain): Magpie's tools as Parlant tools with locked identity`.

### Task 5: Knowledge search as one shared retriever

**Files:**
- Create: `brain/magpie_brain/parlant_knowledge.py`
- Test: `brain/tests/test_parlant_knowledge.py`

**Interfaces:**
- Consumes: `KnowledgeStore.search(team_id, query)`, `format_hits`, `Hit` from `knowledge.py`; `TURNS` from Task 4.
- Produces: `async def magpie_retriever(context: p.RetrieverContext) -> p.RetrieverResult` that reads `TURNS[context.session.id]`, searches with the last two customer messages (same query as `run_reply`), stores the hits on the `TurnContext` (`hits: list[Hit]`, add the field), and returns `RetrieverResult(data={"help_articles": format_hits(hits) or "No help article matches this message."})`. Attached to every team agent in Task 3's build with a stable id per agent. `_setup_retrievers()` runs once per new agent; guard so each retriever registers exactly once.
- Sources: since the "Sources:" line is gone, the response's `sources` = the hits whose article ids the reply's final text was checked against. Rule: keep the existing `split_sources` contract by asking for the line in the agent instructions (keep the "Sources:" sentence from `INSTRUCTIONS` after all), then run `split_sources(reply, hits, train.guidance)`. Guidance labels: the instructions list guidance lines as `G1..Gn` in the same order as today so `split_sources` maps them.

- [ ] **Step 1: Failing tests:** `test_retriever_uses_last_two_customer_messages`, `test_retriever_runs_once_per_turn_with_two_teams` (two team agents built; one turn on team B; search called once, with team B's id), `test_no_hits_says_so`.
- [ ] **Step 2–4:** fail, implement, pass + full suite. **Step 5: Commit** `feat(brain): help-article search as a Parlant retriever`.

### Task 6: The Parlant turn behind `/magpie/reply`

**Files:**
- Create: `brain/magpie_brain/parlant_engine.py`
- Modify: `brain/magpie_brain/main.py` (start/stop `ParlantHost` in a FastAPI lifespan when `engine == "parlant"`; route `/magpie/reply` to `run_parlant_reply`)
- Test: `brain/tests/test_parlant_engine.py`, `brain/tests/test_main.py` (create if missing)

**Interfaces:**
- Consumes: Tasks 2–5; `review_reply`, `cost_of`, `split_sources`, `Message`, `ReplyRequest` from `engine.py`; `Mask` from `safety.py`.
- Produces: `async def run_parlant_reply(request: ReplyRequest, host: ParlantHost, agents: TeamAgents, knowledge: KnowledgeStore, stripe: StripeBackend | None, claude: anthropic.AsyncAnthropic, review_model: str | None, mask: Mask | None) -> dict[str, Any]` returning exactly the keys in Global Constraints.
- Steps inside: mask history (same as `run_reply`); `agent_for(team, train, channel)`; customer = Parlant customer with id `f"{team_id}:{customer.id}"` (create once, `metadata={"verified": ..., "facts": ...}` refreshed each turn); new session per call with `metadata` holding nothing secret (connections stay in `TURNS`); write history events; register `TurnContext`; run the engine turn under `p.Server._current_server_var.set(...)` and `fresh_trace`; collect usage via a listener filtered by trace id; reply = joined `AI_AGENT` `MESSAGE` events of this trace; `split_sources`; our `review_reply` once (same as `run_reply`); cost via `cost_of` per `provider:model` key; `seconds` from start; always remove the `TurnContext` and delete the Parlant session in `finally`.
- Customer facts and "signed in or not" reach the model through a per-turn `p.ToolResult`-free route: add them to the retriever's `data` (`customer` key, using `customer_block`) so they are fenced the same way as today.
- Errors: an exception from the engine turn raises `HTTPException(502, "brain_engine_failed")`.

- [ ] **Step 1: Failing tests** (fake react scripted per test, like `ScriptedClaude` in `test_engine.py`; review via the existing `ScriptedClaude`):
  - `test_response_has_exactly_todays_keys`.
  - `test_reply_and_sources_from_turn`.
  - `test_handoff_tool_sets_handoff_and_note`.
  - `test_preview_turn_proposes_nothing`.
  - `test_masking_happens_before_parlant` (the fake react never sees the card number).
  - `test_two_teams_never_mix` (Review Focus 1).
  - `test_ten_concurrent_turns_stay_separate` (Review Focus 4).
  - `test_new_train_takes_effect_next_turn` (Review Focus 5).
  - `test_engine_failure_returns_502_and_next_turn_works` (Review Focus 3).
  - `test_main_uses_parlant_when_engine_is_parlant` and `..._magpie_by_default` (TestClient; patch `ParlantHost` start for speed if needed).
- [ ] **Step 2–4:** fail, implement, pass + full suite.
- [ ] **Step 5: Commit** `feat(brain): answer replies with Parlant when ENGINE=parlant`.

### Task 7: One Haiku call for all rule matching

**Files:**
- Create: `brain/magpie_brain/parlant_decide.py`
- Modify: `brain/magpie_brain/parlant_host.py` (route `matching.rank[capability=decision]` to it in `production_models`)
- Test: `brain/tests/test_parlant_decide.py`

**Interfaces:**
- Produces: `class HaikuDecisionMaker(DecisionMaker)` implementing Parlant's `decide(state, questions)` (read `brain/parlant/src/parlant/core/nlp/decision.py` and copy the shape of the OpenAI one at `adapters/nlp/openai_service.py:943`): one `client.messages.create` call with a single tool whose input is `{"answers": [{"id": str, "probability": number 0..1}]}` covering every question; missing ids get probability `0.0`; usage reported through `UsageReporter` like other adapters.
- With it, rule ranking at LOW and MEDIUM effort becomes one call per turn (matrix in the facts).

- [ ] **Step 1: Failing tests:** `test_one_call_for_many_questions` (12 questions → 1 `create` call), `test_missing_answers_default_to_zero`, `test_probabilities_are_clamped`, `test_route_registered_for_decision_capability`.
- [ ] **Step 2–4:** fail, implement, pass + full suite. **Step 5: Commit** `feat(brain): batch Parlant rule matching into one Haiku call`.

### Task 8: Trial runner, ADR and docs

**Files:**
- Modify: `brain/trial/run_trial.py` (print and save the brain's `ENGINE` from a new `GET /healthz` field `engine`; save results under `$DATA_DIR/trial/<engine>-<timestamp>.json`), `brain/magpie_brain/main.py` (healthz adds `engine`), `docs/ai-agent-plan.md` (fix line 56: playbooks are Magpie procedures today; Parlant runs them only with `ENGINE=parlant`), `docs/hostinger.md` or the deploy doc that lists brain env vars (add `ENGINE`, `PARLANT_TOOL_PORT`, the 2 GB memory note)
- Create: `docs/decisions/0002-parlant-fork.md` (status "Proposed": context from 0001, what changed in the fork, the gate (≥38/40 correct, 10/10 rule tests, slowest 5% under 10 s), a results table left as "to be filled from the server run", and how to switch back: `ENGINE=magpie`)
- Test: `brain/tests/test_trial_checks.py` (add `test_results_file_names_engine`), `brain/tests/test_main.py` (`test_healthz_reports_engine`)

- [ ] **Step 1–4:** failing tests, implement, pass + full suite.
- [ ] **Step 5: Commit** `docs(brain): ADR for the Parlant fork and trial runs per engine`.

## Not in this plan

- Running the 40-case trial: it needs the Anthropic and Voyage keys, which live only on the server (the CI golden job has no secrets). After this plan, ask Vincent before running `ENGINE=parlant python -m trial.run_trial` in the brain container.
- Switching production to `ENGINE=parlant`: only after the gate passes.
