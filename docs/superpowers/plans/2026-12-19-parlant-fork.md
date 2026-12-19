# Parlant as the Magpie brain, and a Parlant-style site

**Goal:** Fork the open-source Parlant engine and run it as the Magpie brain, so MagpieReply teams get all of Parlant's features. Rebuild the hosted Parlant dashboard's screens inside our AI Agent tab. Restyle the marketing site with Parlant's layout patterns.

**Asked by:** Vincent, 2026-12-19 ("I want to enjoy ALL features of Parlant"; "clone Parlant style and use for MagpieReply marketing site").

**Research:** `docs/research/2026-12-19-parlant.md` (public pages only, items marked "check" were not confirmed). Earlier trial: `docs/decisions/0001-brain.md`.

## What we can and can't take

| Part | License | What we do |
|---|---|---|
| Parlant engine (`emcie-co/parlant`, v4.0.9, 2026-11-24) | Apache-2.0 | Fork it into `brain/parlant/` and run it. Keep its `LICENSE` and `NOTICE`, and mark our changed files. |
| Parlant dashboard (`dashboard.parlant.io`) | Hosted, paid, no source found (check) | Rebuild its screens ourselves in the AI Agent tab. No code or assets copied. |
| parlant.io site look | Their brand | Use the same layout patterns (sections, mockups, spacing). Keep the MagpieReply brand color `#2450ff`, Geist and our own words and images (CLAUDE.md). |

## Feature map

Every Parlant feature, where it lives in MagpieReply and which phase brings it.

| Parlant feature | MagpieReply home | Phase |
|---|---|---|
| Agents (name, instructions, effort, output mode, max steps) | Guidance › Basics, plus an Advanced card | 2 |
| Policies (guidelines: condition + action, weights, priority, entail, depends on, except when) | Guidance (each line gets "When" and "Do") | 2 |
| Procedures (journeys: steps and jumps) | Procedures | 3 |
| Observations (conditions with no action, used by other rules) | New Train page "Observations" | 3 |
| Terms (glossary) | New Train page "Glossary" | 3 |
| Variables and customer variables | Data | 2 |
| Canned responses | New Train page "Saved replies" | 3 |
| Tools (consequential, narration, MCP) | Data connectors and Apps; Stripe, Shopify, Linear stay | 2 |
| Retrievers | Content (our Voyage + FlashRank search becomes a retriever) | 1 |
| Moderation, message review, tool review | Guidance › Safety card | 2 |
| Effort levels and model routes | Guidance › Advanced card (MagpieReply picks the models) | 2 |
| Preambles ("One moment, checking…") | Guidance › Basics toggle | 2 |
| Human handoff (claim, authorize) | Escalation, plus the inbox's existing assign | 1 |
| Labels | Conversation labels (the app's own labels) | 3 |
| Spend budgets | Usage page and per-team caps | 4 |
| Session compaction | Engine setting, no screen | 1 |
| Multilingual | Engine setting, follows the conversation's language | 1 |
| OpenTelemetry traces | Traces page | 4 |
| Sessions list with filters (agent, labels, type, customer, time, spam) | Analyze › Sessions | 4 |
| Turn view (time per turn, cost per turn, which rules fired) | Session page and Preview's "What Magpie did" | 4 |
| Personas and simulated sessions | Test › Simulations | 5 |
| Overview (sessions per hour, top labels) | Analyze › Overview | 4 |
| Spend view | Analyze › Spend | 4 |

## The speed gate

In November Parlant 4.0.3 took 10 to 14 s a turn (16 to 19 s for the slowest 5%), and the go rule was under 10 s. Since we own the fork, Phase 1 changes the three slow parts:

1. **Rule matching:** one batched Haiku call for all policies instead of 9 to 14 calls (v4.0.x already moved pruning to one call, check).
2. **Reply writing:** lower effort for simple turns; stream the reply to the agent.
3. **Message review:** one Haiku pass after the reply, never a rewrite loop.

Phase 1 ends with the 40-case trial (`brain/trial`). The go rule stays: at least 38 of 40 correct, 10 of 10 rule tests, slowest 5% under 10 s. If the fork misses it, Phases 2 to 5 still ship on our own engine with Parlant's features copied in, and the screens stay the same.

## Phases

### Phase 1: Fork and run behind our API (about 2 weeks)
- Fork Parlant v4.0.9 into `brain/parlant/`. Pin it, and add `brain/parlant/UPSTREAM.md` saying how we pull in new releases.
- Add `brain/magpie_brain/parlant_engine.py`. `/magpie/reply` keeps its request and response, so the agent, Preview, replay and Draft/Auto need no change. Behind it, the Parlant engine runs the turn.
- Keep what the brain already does around the turn: PII masking, verified identity from the request, the $50 refund rule, the fact-check pass, preview "would" results, cost and tokens.
- Turn our knowledge search into a Parlant retriever. Turn Stripe, Shopify, Linear, handoff and verification into Parlant tools.
- Fix what broke in the trial: the Anthropic SDK version, `drop_block` for thinking blocks, async customer metadata.
- Storage: Parlant's built-in SQLite and vector store on the brain's `/data` volume. No MongoDB or Qdrant at Beta.
- The speed changes above, then the 40-case trial and an ADR, `docs/decisions/0002-parlant-fork.md`, that replaces 0001.

### Phase 2: Train pages speak Parlant (about 2 weeks)
- Guidance lines become policies: "When" and "Do", priority, and links ("needs", "overrides", "except when").
- Data becomes variables and customer variables.
- New cards: Safety (moderation, message review, tool review) and Advanced (effort, preambles, max steps).
- Publish writes the team's policies, variables and tools into Parlant. Each team is one Parlant agent.

### Phase 3: New Train pages (about 2 weeks)
- Procedures become journeys, with a step editor that shows jumps between steps.
- New pages: Observations, Glossary, Saved replies (canned responses).
- Labels reach the brain, and the brain can set them.

### Phase 4: Analyze like the Parlant dashboard (about 2 weeks)
- Overview: sessions per hour chart, top labels, a 7-day count.
- Sessions: a list with search ("describe what happened"), filters for agent, labels, type, customer, time and spam.
- Session page: each turn with time, cost, and the policies, tools and sources used.
- Spend: cost per day and per agent, with a monthly budget per team.
- Traces through OpenTelemetry.

### Phase 5: Simulations (about 1 week)
- Personas (name, mood, goal) and simulated chats against the draft, graded like Tests. This is the "Simulations" step already in the depth plan's Phase 7.

### Phase 6: Marketing site in Parlant's style (about 1 week, can run alongside)
`website/` is plain HTML built by `website/src/build.mjs`, styled by `website/assets/site.css`, and ships from `claude/brave-mayer-66phgz` through `website-image.yml`.
- **Look:** a near-white page (`#fcfcfc`-like paper), dark ink, lots of space, pill buttons with a large radius, thin borders, one brand color used sparingly. Brand color stays `#2450ff`; the font stays Geist with Geist Mono for code.
- **Home page order:** hero with a live chat mockup, customer logos, a "build it in code" terminal mockup, integrations list, a 3-card feature grid, testimonials, CTA.
- **Product screens:** redraw the `V.*` mockups in `website/src/visuals.mjs` to match the new app screens (Sessions list, turn view, Policies list), with brand logos for every app shown.
- **Icons:** a Lucide icon on every feature card and list row, brand logos for every app named.
- **New pages:** `/ai-agent/policies/`, `/ai-agent/procedures/`, `/ai-agent/simulations/`.

## Monthly bill

Prices marked "check" were not confirmed on the vendor's own page.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Brain memory: Parlant with SQLite and its vector store, about 2 GB instead of 512 MB (trial figure) | $0 more on the shared server if it fits (check) | Part of the planned KVM 8, about 15 GB with team data (check) |
| MongoDB and Qdrant | $0 (not used at Beta) | $0 if SQLite holds; otherwise one more container on the KVM 8, $0 more (check) |
| Haiku: one batched policy match a turn (about 2,500 turns a team a month, ~3,000 tokens) | ~$40 (check) | ~$400 (check) |
| Sonnet replies | same as today, about $840 | same as today, about $8,400 |
| Haiku: one review pass a turn | already in today's bill | already in today's bill |
| Simulations (cap 200 runs a team a month) | ~$20 at full use (check) | ~$200 at full use (check) |
| Traces (OpenTelemetry to our own collector) | $0 | $0 |
| Marketing site | $0 (same container) | $0 |
| **Added to today's bill** | **about $60 a month** | **about $600 a month** |

## Risks

- **Speed:** the fork may still miss the 10 s rule. The gate at the end of Phase 1 catches it before any screen depends on it.
- **Upstream moves fast:** nine patch releases in November. We pull upstream once a month and rerun the trial each time.
- **Dashboard features we can't see:** "Ask about this turn" and some dashboard details are behind a login (check). We build what the screenshots show.
- **v4 wording:** v4 docs say policies, procedures and observations. Strict and fluid canned-response modes and journey state details are not confirmed (check).

## Open questions for Vincent

1. One Parlant agent per team (simple), or one per inbox (more flexible)?
2. Keep our own engine as a fallback switch for a month after the swap?
3. Site first, or brain first? They don't depend on each other.
