# AI Agent dashboard that shows off Parlant: master plan

**Goal:** Give every Parlant feature a clear home in the AI Agent tab, and let AI fill those screens in so a team builds a good agent in minutes.

**Builds on:** `docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md` (today's screens), `docs/superpowers/plans/2026-12-19-parlant-fork.md` (Phases 2 to 5) and `docs/research/2026-12-20-parlant-feature-map.md` (what Parlant 4.0.9 really has). This plan replaces the screen parts of the fork plan's Phases 2 to 5, which were written before we read the source. Their main fixes are below.

**How it fits together:** The screens save drafts in the Train JSON sections we already have. Publish makes them live, and `brain/magpie_brain/parlant_agents.py` turns each published version into a Parlant agent. Parlant has no setup API of its own, so our draft API is the one door in for people, the AI builder, "Ask AI" and a later MCP server.

**Scope check:** This covers several screens and two brain jobs, so it ships in five sub-plans (A to E). Each one gets its own task-by-task plan, written with the writing-plans skill, before it's built.

## What changes from the fork plan

- Parlant 4.0.9 has no Journey object. Procedures stay as flowcharts in a HIGH-weight policy plus `start_procedure`, and the step editor we have keeps working.
- Canned responses are style examples the writer copies from. So the screen is called "Saved replies" and explains that Magpie writes in their style, so readers don't expect word-for-word templates.
- Parlant "variables" aren't worth a screen. Customer facts already arrive through our retriever.
- Guidance lines become an Observation ("When") plus a Policy ("Do"), the way Parlant 4 splits them.

## What we use to build it

| Piece | What it gives us |
|---|---|
| Parlant 4.0.9 (vendored) | Observations, policies, weights, priority, 7 relationship kinds, labels, canned responses, glossary, tools with `consequential`, rule-scoped retrievers, effort, moderation, message and tool review, preambles, streaming, per-turn usage and cost events, session budgets |
| Our Train draft API | Draft, Publish, Versions and rollback for every section, with nothing new to invent |
| `components-next` | Dialogs, dropdowns, comboboxes, popovers, side panel, cards and tables in the app's own look |
| Lucide through Iconify (`@iconify-json/lucide`, already installed) | An icon on every nav item, card, chip and empty state |
| Parlant Dashboard (your screenshots) | The layout for the agent page: tabs with counts, one card per rule with small count chips, and grouped "Behavior / Safety / Models" settings |
| shadcn-vue (`unovue/shadcn-vue`, MIT, copied in) | Layouts for the dashboard, sidebar, data tables with filters, ⌘K command menu and side panels, rebuilt inside `components-next` with our Tailwind tokens. It targets Tailwind 4 and we run 3.4, so we copy layouts and markup and skip the package |
| Vue Flow (`@vue-flow/core` 1.48, MIT, installed) | Drag-and-drop graphs for the Procedures step editor and a map of how rules link |
| Unovis (`@unovis/vue` 1.9, Apache-2.0, installed) | Charts for Spend, Overview and sessions per hour, the same library shadcn-vue's charts use |
| Inspira UI (`unovue/inspira-ui`, MIT, copied in) | A few animated pieces for the "Build my agent" screen, such as a progress reveal while the builder reads the team's data. Tailwind 4 too, so copied and adapted |
| Tremor (`tremorlabs/tremor`, design reference only) | Layout ideas for Spend and Overview cost charts. It's React and its last commit was October 2025, so we take no code from it |
| Claude Sonnet (builder) and Haiku (Ask AI) | Drafting rules, saved replies, glossary terms and tests from the team's own data |

## The AI Agent tab after this plan

Items marked **new** don't exist yet, and **changed** ones exist but gain Parlant fields.

```
Get started            changed: "Build my agent" first
Agent                  new: instructions, Behavior, Safety, Models (Parlant's agent overview)
Train
  Content              as today (the retriever)
  Data                 as today
  Policies             changed: today's Guidance, as When/Do rules
  Observations         new
  Saved replies        new
  Glossary             new
  Tools                new
  Attributes           as today
  Escalation           changed: escalation rules become HIGH-weight policies with a "needs-human" label
  Procedures           as today
Test
  Tests                as today
  Simulations          new
Deploy                 as today
Analyze
  Overview             changed: adds top labels and spend
  Sessions             new: list plus a turn view
  Spend                new
  Performance          as today
```

The things every page shares:
- **Count chips on each rule card**, like Parlant's: linked rules, tools, saved replies and labels, each with its Lucide icon.
- **A side panel editor.** Clicking a card opens it on the right, so the list stays in view.
- **"Draft with AI" on every Train page.** It proposes items from the team's data, each with a source link, and saves them as drafts.
- **⌘K Ask AI.** Type a change in plain words, see the draft diff, then keep or drop it.

## Screens

### Agent (new)
Mirrors Parlant's agent overview.
- **Instructions:** name, persona and the short company summary.
- **Behavior:**
  - Default effort (Low, Medium or High), shown as the same dash meter Parlant uses.
  - Reply style: all at once, or word by word for streaming.
  - Max steps.
  - "Say 'One moment' before lookups", which is preambles.
- **Safety:**
  - Moderation (Auto, On, Off).
  - Message review: a second check before sending.
  - Tool review: a second check before actions.
  - Each one shows its cost per turn next to it.
- **Models:** read-only. It shows which model does each job.

Parlant fields: `create_agent(effort, output_mode, max_steps, moderation, message_review, tool_review, preamble_config)`.

### Policies (changed from Guidance)
- Each card has a title, "When" (optional, the observation), "Do" (the policy), and a weight shown as 1 to 3 bars.
- The side panel adds:
  - Priority.
  - "Raise effort when this applies."
  - "Check twice before acting", which is per-rule tool review.
  - Labels to stamp on the conversation.
  - Tools it unlocks.
  - Saved replies to copy the style of.
  - Links to other rules: "only when", "takes priority over", "never together with", "also apply" and "re-check after".
- Today's guidance categories become Parlant groups, so a category can win over another in one setting.
- Search, plus filter chips for weight, label and tool.

Parlant fields: `create_observation`, `create_policy`, `Weight`, `priority`, `trigger_effort`, `trigger_tool_review`, `labels`, and the relationship kinds `dependency`, `priority`, `exclusion`, `entailment` and `reevaluation`.

### Observations (new)
- A list of situations, such as "Customer reports a damaged item".
- Each card shows which policies, tools and saved replies hang off it.
- Observations can be reused by many policies, which is why they get their own page.

### Saved replies (new)
- Example replies with `{placeholders}`, each tied to one or more observations.
- The page explains that Magpie copies their tone and wording.
- "Pull from past chats" suggests the team's best real replies.

### Glossary (new)
- A term, what it means, and other words customers use for it. Examples: plan names, product nicknames, slang.

### Tools (new)
- One card per tool (Stripe charges, refunds, Shopify orders, verification, handoff, procedures, Linear and connected apps). It shows what the tool does, which rules unlock it, its source (built in, MCP or app) and how often it ran last week.
- A "Moves money or changes data" switch, which is Parlant's `consequential`. It forces tool review on that tool.

### Escalation (changed)
- Today's rules stay. Each one also becomes a HIGH-weight policy with the `needs-human` label, so the brain and the inbox agree on why a chat was handed off.

### Simulations (new)
- **Personas:** a name, mood, goal and the facts the made-up customer knows.
- **Run:** each persona chats with the draft agent, and our Tests grader scores the chat.
- Parlant's open source has no simulator, so we build it on `CustomerKind.PERSONA` and our grader.

### Sessions and turn view (new)
- **Sessions:** a list with search and filters for channel, label, outcome, handoff, cost and date.
- **Turn view:** one row per turn, showing:
  - Time and cost.
  - The policies and observations that matched, and how each was judged (quick match or model check).
  - Tools run, with their inputs and results.
  - The sources used.
  - The fact-check result.
- "Fix this" on any turn opens Ask AI with that turn loaded.

Parlant data: per-turn usage and cost events, matched rules, tool events, labels.

### Spend (new)
- Cost per day, per channel and per conversation, plus a monthly cap per team.
- A cap per conversation uses Parlant's session budget, which ends a turn without a reply once the cap is hit. We then hand off to a person.

### Get started (changed)
- **Build my agent** comes first:
  - Add the website link.
  - Upload files.
  - Connect the help center or Shopify.
  - Allow reading the last 90 days of conversations.
- The builder fills Agent, Policies, Observations, Saved replies, Glossary, Escalation, Procedures and Tests as drafts, with sources. A review screen lists every draft with Keep, Edit and Drop, then one Publish.

## Brain work behind the screens

- **Train JSON version 2:** new sections `agent`, `observations`, `saved_replies`, `glossary` and `tools`, plus the new Policy fields. Version 1 sections still load, and each Guidance line maps to a Policy with no "When".
- **`parlant_agents.py`:**
  - Map every new field onto the Parlant calls listed above.
  - Groups for categories.
  - Relationships for links.
  - `consequential` for tools flagged as moving money or changing data.
- **Turn record:** save matched rules, judging method, tool events, labels and cost per turn to the agent service's Postgres, so the turn view and Spend can read them.
- **Labels:** copy Parlant's session labels onto the Chatwoot conversation as normal labels.
- **Magpie engine:** when `ENGINE=magpie`, the new sections are added to the prompt as plain text. That way the screens work before the Parlant trial passes, and get sharper after it.

## Sub-plans and order

| Sub-plan | What ships | Rough size |
|---|---|---|
| A. Rules | Train JSON v2, Policies with When/Do, Observations, Saved replies, Glossary, brain mapping | 2 weeks |
| B. Agent and Tools | Agent page (Behavior, Safety, Models), Tools page, consequential switch, labels into the inbox | 1.5 weeks |
| C. See what happened | Turn record, Sessions, turn view, Spend, budgets | 2 weeks |
| D. AI builds it | Build my agent, Draft with AI on every page, ⌘K Ask AI, then an MCP server on the same draft API | 2.5 weeks |
| E. Simulations | Personas and graded simulated chats | 1 week |

A comes first because B, C and D all write or show its new fields. D can start its reading and drafting work alongside A, as long as it saves in the version 2 format.

## Review focus

1. A team with version 1 Guidance publishes after the upgrade. Every line must still reach the brain with the same meaning.
2. A rule link forms a loop, such as A needs B and B needs A. The editor blocks it before it can be saved.
3. The builder drafts something that conflicts with an existing rule. The conflict shows on the review screen, so it never goes live without a person seeing it.
4. A conversation hits its spending cap mid-turn. The customer gets a person, and never silence.
5. Ask AI is told to "delete all rules". It only makes a draft, and that draft shows every removal.

## Monthly bill

Prices marked "check" were not confirmed on the vendor's own page. These are added to the fork plan's bill.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Screens, turn records, labels, Spend | $0 (same servers and database) | $0, with about 2 GB more Postgres a month for turn records (check) |
| Builder: one Sonnet run per build, about 200k tokens in and 20k out, about $0.90 (check), 3 builds a team a month | ~$135 (check) | ~$1,350 (check) |
| Ask AI and Draft with AI: Haiku, about $0.02 a request (check), capped at 100 a team a month | ~$100 at full use (check) | ~$1,000 at full use (check) |
| Tool review on money and data actions only, about 5% of turns, about $0.01 each (check) | ~$6 (check) | ~$60 (check) |
| Message review (off by default, a team can switch it on) | $0 by default | $0 by default |
| Simulations | already in the fork plan | already in the fork plan |
| **Added** | **about $240 a month at full use** | **about $2,400 a month at full use** |

Builds mostly happen in a team's first month, so the builder line drops once teams settle in.

## Next step

Write sub-plan A as a task-by-task plan, then build it the same way as Phase 0, with a review after every task.
