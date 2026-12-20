# MagpieReply AI agent map (as of 2026-12-20, read-only survey)

Paths: B = /home/user/magpiereply/brain/magpie_brain, A = /home/user/magpiereply/agent/src,
D = /home/user/magpiereply/app/javascript/dashboard/routes/dashboard/aiAgent, R = Rails app/controllers/api/v1/accounts.

## 0. Architecture in one paragraph
Rails (Chatwoot fork) -> proxy controllers (R/ai_agents/*) -> TypeScript "agent" service (own Postgres schema `agent`, pg-boss queue)
-> Python "brain" (FastAPI) POST /magpie/reply. Brain has two engines: `ENGINE=magpie` (default, own Claude tool loop, engine.py run_reply)
and `ENGINE=parlant` (forked Parlant 4.0.9 vendored in brain/parlant, run IN-PROCESS; Parlant's API port is never bound).
The Parlant path is opt-in; the default and fallback is not Parlant. ADR 0002 status is "Proposed": the 40-case trial results are "to be filled".
Parlant is used as a rule matcher + turn runner only. Every session is single-turn and deleted after the reply; history is replayed each request.
The Rails side has NO ai_agent ActiveRecord models: all AI Agent state lives in the agent service (tables below).

## (a) Dashboard screens (AI Agent tab). Routes: D/aiAgent.routes.js. Layout: D/AgentLayout.vue, nav: D/components/AgentNav.vue
Sidebar groups: Get started / Train (Content, Data, Guidance, Attributes, Escalation, Procedures) / Test (Tests) / Deploy (per channel) / Analyze (Overview, Performance, Traces, Versions) + Preview panel (PreviewPanel.vue) + Publish bar.
Train pages share one pattern: edit a draft per section, one Publish copies draft -> live (agent.train_sections state draft|live, optimistic lock on updated_at; A/train/sections.ts). Releases/rollback in agent.releases (015).

| Screen | Route name / file | What the user sets | Storage / API | Status |
|---|---|---|---|---|
| Get started | ai_agent_get_started, pages/GetStarted.vue | Checklist of setup steps | GET ai_agent/setup -> agent (setups_controller) | Real |
| Content | ai_agent_content, pages/Content.vue + SourcesTable, ImportDialog, SnippetEditor, Recommendations | Websites (crawl), file uploads, snippets, imports (Zendesk, Shopify, Intercom, Notion, Confluence), per-source/portal "use for Magpie", content gaps (suggested snippets) | agent.knowledge_sources, knowledge_documents, portals, gaps; synced to brain PUT /magpie/knowledge/{team} (Voyage + FlashRank). API sources/snippets/portals/gaps/imports | Real |
| Data | ai_agent_data, pages/Data.vue + AppConnections, CustomerFields | Which customer fields (built-in + custom attributes) Magpie may read ("customer_data.enabled"); connect apps: Stripe, Linear, HubSpot, Shopify (lookups), Notion/Intercom/Atlassian (imports) via OAuth/MCP; contact preview | train_sections.customer_data; agent.connections, oauth_clients; API apps, train/customer_data/preview | Real (HubSpot lookups connect only; no HubSpot tool in brain, see below) |
| Guidance | ai_agent_guidance, pages/Guidance.vue + GuidanceBasics, GuidanceCategory, GuidanceEditor | Name, tone (warm/neutral/formal), length (short/standard/long); guideline lines: category (5), title, text, enabled | train_sections basics + guidance; Rails TrainSectionsController PERMITTED | Real. Only title+text reach Parlant; no When/Do split, priority or links |
| Attributes | ai_agent_attributes, pages/Attributes.vue + AttributeEditor | Conversation attributes (key, name, description, purpose escalation/routing/filtering/reporting, values with descriptions, enabled); also spam guidance categories | train_sections.attributes; detected by brain POST /magpie/detect (one Haiku call, B/detect.py), written to conversation custom_attributes `magpie_<key>` (A/jobs/turn.ts:324-348); Rails concern AiAgentAttributeSync | Real. Not a Parlant feature (outside the Parlant turn) |
| Escalation | ai_agent_escalation, pages/Escalation.vue + RuleEditor, ConditionRow, ContactPicker | (1) Rules: conditions on attributes/customer fields -> action (kind, team, priority); (2) free-text "hand-off guidance" lines | train_sections.escalation {rules, guidance}. Rules are evaluated in CODE in the agent (A/train/escalation.ts:84-110), never sent to brain. Guidance lines go to brain as escalation_guidance | Real. Rules = agent code; guidance = Parlant policy |
| Procedures list | ai_agent_procedures, pages/Procedures.vue | Procedures list, enable, per-inbox targeting | train_sections.procedures | Real |
| Procedure editor | ai_agent_procedure, pages/Procedure.vue + StepList, StepEditor | Title, "when", steps: instruction / tool (stripe, linear, hubspot, shopify) / condition (then/otherwise, one level) / hand_off(team) / end; checker returns `problems` | same; brain renders steps as a mermaid flowchart inside one policy (parlant_agents.py:159-205) | Real. Not a real Parlant Journey |
| Tests | ai_agent_tests, pages/Tests.vue + ReplayTests, QuestionTests | Replay test (Magpie now vs reply a teammate sent, graded by /magpie/grade); question sets with expected answers run against the draft | agent.eval_runs, eval_cases, test_questions; API tests, questions, questions/run | Real. No simulations/personas |
| Deploy/:channel | ai_agent_deploy, pages/Deploy.vue + DeployStage, ChannelModeRow, WidgetInstall | Per inbox: Off/Draft/Auto mode, audience; widget install code | agent.inbox_settings; API inboxes/:id, deploy | Real |
| Overview | ai_agent_overview, pages/Overview.vue + NeedsYouList | Read-only: things that need a person, weekly numbers | GET overview | Real (read-only) |
| Performance | ai_agent_performance, pages/Performance.vue + WeeklyChart, UsageSummary | Read-only weekly chart and usage/cost summary; monthly cap set via PUT /accounts/:id/cap in agent | agent.usage, runs; API overview, summary | Real but thin: no per-policy/label/session analytics |
| Traces | ai_agent_traces, pages/Traces.vue | Read-only list of runs, open one to see steps (tools, cost) | agent.runs, run_steps; API runs, runs/:id | Real. Own table, NOT OpenTelemetry, no Parlant "which policies fired" |
| Versions | ai_agent_versions, pages/Versions.vue | Release history, roll back | agent.releases; API releases, releases/:n/rollback | Real |
| Preview panel | components/PreviewPanel.vue, PreviewTimeline | Chat with draft or live settings as a chosen customer; shows tools "would do", sources, guidelines used, handoff | POST ai_agent/preview -> agent/preview.ts -> brain with preview:true | Real |
| Settings > AI agent | routes/dashboard/settings/aiAgent/aiAgent.routes.js; onboarding/inbox-setup/MagpieSetupStatus.vue | Enable/disable, inbox list, mode draft/auto | ai_agent show/update -> agent | Real |
| Not present in UI | (none) | No Observations, Glossary, Saved replies (canned), Safety, Advanced (effort/max steps/preamble), Variables, Labels, Sessions list, Simulations, Spend-by-agent, tags screens | n/a | Not built (planned) |

Dead links to note: Rails routes exist for verification_emails (R/ai_agents/verification_emails_controller.rb) used by the widget flow, not a screen.

## What the agent service sends the brain (A/brain.ts BrainTurnRequest; consumed by B/engine.py ReplyRequest:146)
team_id; customer {id,name,email,verified,facts[{label,value}]}; history[{role,content}]; connections[{provider,url,token}] (fresh key per app, MCP);
can_verify_email, verification (passed|failed); train (BrainTrain: name, tone, length, guidance[enabled], escalation_guidance[enabled], procedures[enabled for inbox], handoff_teams); preview; channel (chat|email).
Response: reply, sources, check (fact-check), handoff_note, guard.flagged (attack), masked_messages, tools, proposals, handoff{team,reason}, procedure, guidance ids, verification_email, seconds, cost_usd, tokens.
Other brain endpoints: PUT /magpie/knowledge/{team}, POST /magpie/grade, POST /magpie/detect, GET /healthz (B/main.py).
Agent tools/integrations: A/apps.ts PROVIDERS = stripe, linear, hubspot, shopify (lookups); notion, intercom, atlassian + zendesk (imports). MCP client A/mcp.ts. Shopify via Admin API (A/shopify-auth.ts). Sources/imports in A/sources.ts, A/imports/*.
Brain tools actually offered: list_recent_charges, propose_refund (Stripe), shopify_orders, send_verification_code, transfer_to_human, start_procedure, call_linear (read-only team MCP apps; HubSpot tools would ride the same team_data_tools path).

## (b) Parlant features: used / turned off / replaced / unused
Parlant SDK = brain/parlant/src/parlant (v4.0.9, vendored; sdk.py Agent at 1961, create_policy 1994, create_observation 2076, create_canned_response 2143, create_term 2171, create_variable 2200, attach_retriever 2321, Server.create_agent 4509, create_customer 4679).

### USED
| Parlant feature | How MagpieReply uses it | file:line |
|---|---|---|
| p.Server embedded | One in-process server; own API never bound; tool service on 127.0.0.1:PARLANT_TOOL_PORT (8818); PARLANT_HOME=$DATA_DIR/parlant | B/parlant_host.py:11-14, 202-215; config.py:parlant_tool_port |
| Agent (create_agent) | One agent per (team, channel, sha256 of Train JSON [:12]); id "{team}:{channel}:{hash}"; LRU 500; rebuilt on every publish | B/parlant_agents.py:46-47, 62-65, 260-271; MAX_AGENTS :52 |
| Agent instructions | MagpieReply INSTRUCTIONS + CHAT_STYLE/EMAIL_STYLE + team name, tone line, length line (fenced <team_instructions>) | parlant_agents.py:88-111; engine.py:39-46; train.py TONE_LINES/LENGTH_LINES |
| Policies (= guidelines), always-on | The 9 numbered engine RULES become policies "Rule N: ..." with p.MATCH_ALWAYS (no LLM match) and priority=10 | parlant_agents.py:76-85, 285-290 (CORE_RULE_PRIORITY=10 at :53); engine.py:48-57 RULES |
| Policies, matched per turn | Team guidance lines -> policy content "[G{n}] ... <team_instructions>title: text</...>", title=line.title, weight=MEDIUM, priority=0. No condition/action split: whole text is the content and Haiku decides relevance | parlant_agents.py:114-122, 294-301 |
| Policies + labels + weight | Escalation guidance lines -> policy, labels=["needs-human"], weight=HIGH | parlant_agents.py:125-134, 304-311 |
| Policies as procedures (stand-in for Journeys) | Each team procedure = one policy, weight=HIGH, content = intro sentence + mermaid flowchart; model must call start_procedure tool first | parlant_agents.py:159-205, 313-318; parlant_tools.py:163-166 |
| Observation (always-on) | One observation "Magpie's tools", condition fixed text, evaluation_func=MATCH_ALWAYS, carries all tools (start_procedure only if team has procedures) | parlant_tools.py:227-245 |
| Tools (@p.tool, ToolContext, ToolResult) | list_recent_charges, propose_refund, shopify_orders, send_verification_code, transfer_to_human(team enum), start_procedure, call_linear. Identity locked to request through TURNS[session_id]; tool names also gated per turn | parlant_tools.py:97-211, 68 |
| ToolResult control | Handoff returns control={"mode":"manual"} so the session flips to manual | parlant_tools.py:71-74 |
| Retriever | One shared magpie_retriever on every agent: searches team articles (Voyage+FlashRank via KnowledgeStore), returns customer facts, signed-in line, app notes, help_articles, handoff_teams as RetrieverResult.data | parlant_knowledge.py:25-67 |
| Customers | create_customer(name="Customer", id="{team}:{customer.id}") on first use; only an id anchor, real identity/facts come from request | parlant_engine.py:218-229 |
| Sessions/events | Per request: store.create_session, write history as MESSAGE events (trace_id "history"), run CompassEngine.process, read AI_AGENT messages, delete session. session_store="transient" | parlant_engine.py:152-205, 232-246; parlant_host.py:207 |
| Effort | effort=LOW | parlant_agents.py:265 |
| Output mode | output_mode=BLOCK (one full message, no streaming) | parlant_agents.py:264 |
| Max steps | max_steps=6 (5 tool rounds + reply, mirrors MAX_TOOL_ROUNDS) | parlant_agents.py:55, 270 |
| Preamble config | PreambleConfiguration.discourage() | parlant_agents.py:269 |
| Model routes | "*": anthropic; react -> claude-sonnet-5-5 (pinned, no effort qualifiers); matching.*, review.*, indexing, compaction -> claude-haiku-5-5; embedding.* -> our Voyage (voyage-3.5, 1024 dims); tokenizer -> local o200k estimate | parlant_host.py:43-48, 163-186, 225-238 |
| Custom DecisionMaker | HaikuDecisionMaker on route matching.rank[capability=decision]: ONE forced-tool Haiku call answers all rule questions (8 s timeout, 1 retry); failure = DecisionError -> turn 502 | parlant_decide.py:1-188; parlant_host.py:46-50, 183-186 |
| Custom Embedder | VoyageEmbedder behind Parlant's Embedder interface (all texts embedded as "document") | parlant_host.py:97-128 |
| CompassOptimizationPolicy override | FastPolicy: process delay 0, no hedge, no prefill fan-out | parlant_host.py:56-66, 243 |
| UsageReporter listener | UsageLedger per trace id -> tokens and cost_usd (cache write 5m/1h priced) | parlant_host.py:131-160; parlant_engine.py:108-111, 249-281 |
| Indexing / training | Index only the new agent's rules (pops server._rule_indexing_requests private field); TrainingService.train_agent at build | parlant_agents.py:320-345, 254-282 |
| Cleanup of agent | _forget removes rules, tool associations, evaluator registrations, retrievers, preamble config, recall frame, agent | parlant_agents.py:347-380 |
| Fork patch | Server._setup_retrievers runs each retriever once and per agent; _remove_retrievers added | brain/parlant/UPSTREAM.md |

### TURNED OFF or REPLACED
| Parlant feature | State | Replaced by | file:line |
|---|---|---|---|
| Moderation | OFF (p.Moderation.OFF) | Our Presidio masking of history before Parlant (mask_history), plus Haiku attack check in review_reply | parlant_agents.py:266; parlant_engine.py:98; engine.py:237 |
| Message review | OFF (message_review=False) | Our single post-turn Haiku fact check review_reply (unsupported-claims list, handoff note, attack flag) | parlant_agents.py:267; parlant_engine.py:113-131; engine.py:102-127, 202 |
| Tool review | OFF (tool_review=False) | Code guards in tools (not_allowed, unknown_team, already_verified, $50 refund rule, preview "would") | parlant_agents.py:268; parlant_tools.py |
| Persistent sessions / customers | transient stores | History replayed from Chatwoot each turn | parlant_host.py:207-208 |
| Parlant REST API / dashboard / chat UI | Not bound; api/chat dist (50 MB) left out of the vendored tree | Our Rails + agent API | parlant_host.py:2-5; UPSTREAM.md |
| Background work (post-reply rule pruning, cache warm for next turn) | Denied: SingleUseSessions cost policy blocks WorkKind.BACKGROUND | n/a | parlant_host.py:69-79, 242 |
| Session compaction | NeverCompact.needs_compaction False | n/a (one-turn sessions) | parlant_host.py:81-94, 244 |
| Hot reload, diagnostic reports | off | n/a | parlant_host.py:209-210 |
| Hedging, process delay, prefill fan-out | zeroed | n/a | parlant_host.py:56-66 |
| Parlant's own cost per call | Replaced by our PRICES table (unknown model = $0 + warning) | engine.py:33-37; parlant_engine.py:262-281 | |
| Parlant embedder | Replaced by Voyage; tokenizer by local estimator | parlant_host.py:97-128 | |
| Rule-by-rule Haiku matching | Replaced by batched HaikuDecisionMaker | parlant_decide.py | |
| Parlant's handoff (claim/authorize operator) | Not used: handoff is transfer_to_human tool + control manual, executed by agent service/Chatwoot assign | parlant_tools.py:143-160 | |
| Parlant tool service externally | Only localhost tool port; tools read TURNS in-process | parlant_host.py:211 | |

### UNUSED (exist in vendored SDK, nothing in MagpieReply calls them)
- Journeys / true Procedures with states and transitions (procedures are mermaid text in a policy).
- Observations beyond the single tools one (no team-defined observations, no observation-triggered effort/labels/reviews).
- Canned responses (Agent.create_canned_response sdk.py:2143; no Saved replies feature).
- Glossary terms (create_term sdk.py:2171). Ordinary help articles go through the retriever instead.
- Variables and customer variables (create_variable sdk.py:2200). Customer facts are injected via retriever data instead; customer_data section drives which facts the agent fetches.
- Policy relationships: priority between team rules (all team rules priority 0, core 10), entail, depends_on, exclude / except_when, reevaluate_after tool.
- Weights other than MEDIUM/HIGH, or any team-editable weight; evaluation_func other than MATCH_ALWAYS (no code-based relevance).
- Labels from the brain to Chatwoot ("needs-human" label is set on a policy but nothing reads labels back).
- Customer tags, customer groups, JWT customer tokens, guest tokens, auth config (p.AuthConfig).
- Streaming / rich output / attachments (BLOCK mode only).
- Effort above LOW, adaptive effort via observations, model route qualifiers like react[effort>=high].
- Spend budgets / session budget (Agent.create_session_budget sdk.py:2559). Spend is capped by agent service monthly cap, not Parlant.
- Multilingual scaffolds, personas / simulated sessions, domains, OpenTelemetry traces (Parlant tracer used only for fresh_trace id), session labels, custom events, mem0-style cross-session memory, on_messages_emitted hooks, ToolRecaller min_relevance_score, MCP tool service (MCP handled by agent service and call_linear wrapper), consequential tools / narration flags.
- Preambles: set to discourage, so never shown.
- Group-based multi-agent, Agent store persistence (agents rebuilt and deleted by us).

### How each MagpieReply setting maps into Parlant
| MagpieReply setting | Maps to |
|---|---|
| Train > basics.name | agent name (fenced) + "Your name is X" in instructions |
| basics.tone, basics.length | One sentence each appended to agent instructions (train.py TONE_LINES, LENGTH_LINES) |
| guidance[].category (5 values) | Ignored by Parlant path (used only in magpie engine team_block grouping); title -> policy title, text -> content, id -> label G{n} for Sources line, kept in handle.guidance_ids |
| guidance enabled | Filtered in agent (for-brain.ts) before send; disabled never reaches brain |
| escalation.guidance | policies labelled needs-human, HIGH weight |
| escalation.rules | NOT in Parlant: evaluated in agent code against attributes/facts (A/train/escalation.ts) |
| handoff_teams | transfer_to_human(team) enum check + retriever text |
| procedures | one HIGH policy each (mermaid) + start_procedure tool; steps' tool kinds stripe/linear/hubspot/shopify only change step text |
| customer_data.enabled | Agent service builds facts[]; brain retriever passes as data.customer; not a Parlant variable |
| attributes | Separate /magpie/detect call, outside Parlant |
| Content sources | Brain KnowledgeStore (SQLite/vector, Voyage + FlashRank); retriever |
| Connected apps | request.connections -> TurnContext.stripe/shopify/team_tools; tools attached to the one observation |
| channel (chat/email) | agent id + CHAT_STYLE/EMAIL_STYLE in instructions |
| preview flag | Tools return "would" descriptions; TurnContext |
| Inbox mode Off/Draft/Auto, audience | Agent service only |
| Monthly cap | Agent service only |
| Core RULES 1-9 (duplicate charge, sign-in first, chargebacks, refund timing, person on request, upset/legal, no answer, others' data, keep private) | Always-on policies priority 10 |

## Evidence of status
- git log: abe687a "feat(brain): run replies on a Parlant fork behind ENGINE=parlant" (Phase 1 only), 4320972 Parlant-style site, c62fca6 GSAP/Lenis/Motion/Lucide/Open Props on website, 4112f59 agent skill packs.
- Tests: brain/tests/test_parlant_{agents,decide,engine,host,knowledge,tools,vendor}.py with parlant_fakes.py (fakes, no network). No Python test hits live Sonnet through Parlant.
- Gate numbers for the Parlant fork are NOT filled in docs/decisions/0002-parlant-fork.md ("to be filled from the server run"). Treat Parlant as unproven in production; Magpie engine got 39/40, 2.5 s typical, ~$0.0067/turn.

## (c) Phases still planned
From docs/superpowers/plans/2026-12-19-parlant-fork.md (Parlant master plan) and docs/ai-agent-plan.md, docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md.

Parlant fork phases
- Phase 1 (fork + run behind API): code done behind ENGINE=parlant; REMAINING: 40-case trial on server, fill ADR 0002 gate (>=38/40, 10/10 rule tests, p95 < 10 s, < $0.03/turn), Docker build check (networkx pulls matplotlib/pandas/scipy), stream reply to agent, "lower effort for simple turns" not done (effort fixed LOW), decide default engine.
- Phase 2 (~2 wk): Guidance lines get "When" and "Do", priority, links (needs / overrides / except when); Data -> variables + customer variables; new Safety card (moderation, message review, tool review) and Advanced card (effort, preambles, max steps); Publish writes policies/variables/tools into Parlant; key policy ids by content hash to avoid reindex after publish.
- Phase 3 (~2 wk): Procedures become real journeys with jump editor; new pages Observations, Glossary, Saved replies (canned responses); labels reach the brain and brain can set them.
- Phase 4 (~2 wk): Analyze like Parlant dashboard: Overview (sessions/hour, top labels, 7-day count), Sessions list (search "describe what happened", filters agent/labels/type/customer/time/spam), session turn view (time, cost, policies/tools/sources used), Spend (per day/agent, monthly budget per team), OpenTelemetry traces.
- Phase 5 (~1 wk): Simulations (personas: name, mood, goal; simulated chats graded like Tests; cap 200 runs/team/month).
- Phase 6 (~1 wk, parallel): website in Parlant style (already partly done: commits 4320972, c62fca6); new pages /ai-agent/policies, /procedures, /simulations.
- Open questions in plan: one agent per team vs per inbox (built: per team+channel), keep Magpie engine fallback a month, site vs brain first.

Product plan phases (docs/ai-agent-plan.md section 6; 0-3, AI Agent tab, Train area DONE)
- Phase 4 Playbooks and actions (3 wk): playbook editor/checker, rules in engine, approved wording, confirm buttons, approvals, pause/resume.
- Phase 5 Copilot (2 wk): draft/improve/translate, Ask Copilot, summaries, suggested next step, Investigate.
- Phase 6 Learning and triage (2 wk): suggested articles, knowledge health, style learning, memories, quiet sweep, auto-sort, out-of-office.
- Phase 7 Watch and simulations (2 wk): simulated customers, Watch scoring, Monitors, alerts, outage detection.
- Phase 8 Connections and insights (3 wk): rest of MCP list, custom tools, Omniscient MCP, MagpieReply MCP server, reports, topic trends, revenue signals.
- Phase 9 Voice (3 wk): Twilio phone agent.
Train-UI spec (2026-12-19-ai-agent-train-ui.md) pending items: Test > Simulations (spec Phase 7), Skills page (section 9, "Phase 7"), "Draft it with AI" procedure modal (8.2), Analyze tiles on Performance (4 stat tiles: solved %, handed off %, chats joined, spent), Deploy 3-stage flow cards (partly built as DeployStage), data connector editor with 4 tabs (API/Data/Magpie/Security, section 4.2, plan Phase 5), Topics and Monitors (later plan). "Not copied": Operator chat, voice, code transforms, A/B releases, Goals.

## Gaps vs "ask AI to populate / headless onboarding" (relevant to the coordinator's question)
- No screen or endpoint where AI drafts guidelines/procedures from uploaded docs or a business description. Only seed-like things: "Draft it with AI" for procedures is specced (8.2) but not built; Content gaps -> suggested snippets exists (Recommendations.vue, gaps endpoint). Nothing populates Train sections from onboarding.
- Every Train section is a typed JSON blob with a Rails strong-params whitelist (train_sections_controller.rb:2-14), so an AI/MCP writer could PUT drafts via the same API (agent has MCP code A/mcp.ts as client; plan Phase 8 lists a MagpieReply MCP server, not built).
