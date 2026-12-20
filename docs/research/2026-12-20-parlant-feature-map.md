# Parlant feature map for MagpieReply

This page compares everything Parlant 4.0.9 can do with what MagpieReply uses today. It ends with a ranked list of features to build. Two longer files back it up:

- [parlant-map/parlant-inventory.md](parlant-map/parlant-inventory.md): every Parlant capability, with the SDK call, its options and `file:line` in `brain/parlant/src/parlant`.
- [parlant-map/magpie-usage.md](parlant-map/magpie-usage.md): every AI Agent screen, what it saves and which Parlant features the brain uses.

Both were read from the source on 20 Dec 2026, and the main claims were spot-checked by hand.

## The big finding

Open-source Parlant has no setup screens and no setup API. `api/agents.py` says agents are configured in code. Its REST API only lists agents, manages customers and runs sessions. Parlant's hosted Dashboard (the screens with Policies, Observations, Canned responses, Tools and Retrievers) edits agents through a private websocket to Parlant's servers, and its code isn't public.

MagpieReply already has the missing piece. Each team's Train settings are saved as JSON drafts through the Rails API, and `brain/magpie_brain/parlant_agents.py` turns them into a Parlant agent on the first reply after a publish. So our Train JSON is the "headless" setup layer. Anything that can write those drafts can build an agent: a person in our screens, an AI builder during onboarding, or an outside tool through an API or MCP server.

## Parlant 4 terms

Parlant 4 renamed its older ideas, so older docs and our own plans use different words.

| Parlant 4 | Older name | What it is |
|---|---|---|
| Observation | Guideline condition | "When this happens": a situation the engine checks for, with an optional note |
| Policy | Guideline action | A standing instruction, which can unlock tools and saved replies |
| Weight (LOW, MEDIUM, HIGH) | Criticality | How hard the engine checks the rule |
| Group | Tag | A set of rules or customers |
| Canned response | Utterance | An example reply the writer copies the style of, not a fixed template |
| Relationship | | entailment, priority, dependency, dependency_any, exclusion, reevaluation, overlap |

There is no Journey object in 4.0.9. Our Procedures run as a HIGH-weight policy holding a flowchart, plus a `start_procedure` tool.

## What we use, what we switched off, what we don't touch

| Parlant feature | MagpieReply today | Where |
|---|---|---|
| Agent per team, channel and Train version | Used | `parlant_agents.py` |
| Policies | Used: 9 core rules always on, Guidance as MEDIUM, Escalation as HIGH with a `needs-human` label | `parlant_agents.py` |
| Observations | One always-on observation that carries all tools | `parlant_tools.py` |
| Tools | 7 tools: charges, refunds, Shopify orders, verification, handoff, procedures, Linear | `parlant_tools.py` |
| Retriever | One, for help articles and customer facts | `parlant_knowledge.py` |
| Model routes | Sonnet writes, Haiku matches and indexes, Voyage embeds | `parlant_host.py` |
| Effort, output, steps | LOW, BLOCK, 6 | `parlant_agents.py` |
| Moderation, message review, tool review | Off. Presidio masking and our own fact check replace them | `parlant_host.py`, `engine.py` |
| Compaction, background work, stored sessions | Off. Each reply is a fresh session | `parlant_host.py` |
| Observation + Policy pairs (When/Do) | Not used | |
| Relationships | Not used | |
| Canned responses | Not used | |
| Glossary | Not used | |
| Variables | Not used | |
| Rule labels read back into the inbox | Not used | |
| Rule-scoped retrievers | Not used | |
| Per-rule trigger effort or review | Not used | |
| Streaming | Not used | |
| Session budgets and cost limits | Not used | |
| Per-turn usage and cost events | Partly: our own usage ledger | `parlant_host.py` |

Some Train settings skip Parlant today. Escalation rules also run as code in `agent/src/train/escalation.ts`, Attributes use a separate `/magpie/detect` call, and Guidance categories are ignored on the Parlant path.

## Parlant Dashboard screens vs ours

| Parlant Dashboard | MagpieReply screen | Gap |
|---|---|---|
| Agent overview: instructions, effort, output, max steps | Get started, Guidance | No Advanced card for effort, steps or preambles |
| Safety: moderation, message review, tool review | none | No Safety card |
| Policies | Guidance, Escalation | No When/Do split, weight or priority |
| Observations | none | Missing |
| Canned responses | none | Missing (planned as Saved replies) |
| Tools | Data, connections | No list of tools with the rules that unlock them |
| Retrievers | Content | Fine as is |
| Sessions | Traces, Preview | No per-turn view of which rules matched |
| Spend | Overview, Performance | No spend per agent or per conversation |
| Customers, Personas | none | Personas only matter for simulations |
| Models: routes | none | Fine to keep hidden |

Parlant's open source has no tests, evaluations or simulated customers. Our Tests screen is ahead of it here.

## Features to build, best first

1. **AI agent builder in onboarding.** It reads the website, uploaded files, the help center and past conversations, then writes draft Train sections: instructions, Guidance as When/Do pairs, Escalation, Procedures, Saved replies, Glossary terms and Tests. Each item links to its source. It saves through the same draft API, so people review the drafts and press Publish. This is the biggest win, and the next item's When/Do pairs give it a richer format to fill.
2. **When/Do Guidance.** Each line becomes an Observation plus a Policy, with weight and priority. This matches Parlant's real model and makes rules match more reliably than one long instruction.
3. **Ask AI and a MagpieReply MCP server.** One box in the AI Agent tab, and the same actions over MCP, so people can change the agent by asking ("send refunds over $200 to a person"). It writes drafts, never live settings.
4. **Saved replies.** Canned responses attached to observations. The builder can pull them from the team's best real answers.
5. **Glossary.** Product names, plan names and slang, so Magpie reads customers right.
6. **Rule links in Guidance.** Simple options like "only when", "takes priority over" and "never together with", which map to Parlant's dependency, priority and exclusion relationships.
7. **Rule labels into the inbox.** When a rule matches, Parlant stamps a label. We can copy it onto the conversation as a normal inbox label, so teams can filter by refund, VIP and so on.
8. **Safer actions.** Turn on tool review for actions that move money (`propose_refund`) through `consequential=True`, and raise effort only when those rules match. This costs a few cents more on those turns only.
9. **Rule-scoped lookups.** Run the Shopify or Stripe lookup only when an order or billing rule matches, which cuts wasted calls.
10. **Turn view and spend.** Show which rules matched, which tools ran and what each reply cost, using Parlant's per-turn usage events. Add a spending cap per conversation with session budgets.
11. **Streaming replies** in chat, so answers start showing sooner.
12. **Simulations.** Our own version: personas chat with the agent and the Tests grader scores each run. Parlant's is hosted-only.

Each feature still needs its own plan with costs at Beta (50 teams) and Growth (500 teams), as `CLAUDE.md` asks. Items 2 to 12 only matter once the trial passes and `ENGINE=parlant` becomes the default. Item 1 works with either engine.
