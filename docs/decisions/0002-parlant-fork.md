# 0002: A forked Parlant engine beside our own

December 19, 2026. Status: **Proposed**. The server run below decides it.

## Context

`0001-brain.md` said no-go for Parlant 4.0.3. It matched about 9 to 14 rules per turn with one Haiku call each, its reply check rewrote drafts up to 5 times, and the slowest 5% of turns took 16 to 19 s against a 10 s limit. The Magpie engine passed every rule and is still the default.

We want Parlant's rule matching and procedures (mermaid flowcharts) as a base for later phases, so we forked version 4.0.9 into `brain/parlant/` and fixed what made the trial slow. It runs inside the brain process and only when `ENGINE=parlant`. The request and response of `/magpie/reply` stay the same.

## What changed since the November trial

- **Batched matching.** A `HaikuDecisionMaker` scores all candidate rules in one Haiku call instead of one call per rule.
- **No hidden waits.** Hedging, the burst delay and prefill are off.
- **No background work.** Parlant's post-turn work and compaction are skipped. Each reply uses a fresh session, so that work would never be used.
- **Our own review pass.** Parlant's message review is off. Our single fact-check pass (`review_reply`) runs once after the turn.
- **Retriever fix.** Each agent's retriever is set up once and only runs for that agent's turns (see `brain/parlant/UPSTREAM.md`).
- **Cheaper indexing.** Only the new agent's rules are indexed when a team is added or changes, so cost does not grow with the number of teams.
- **One agent per team.** Each team's Train settings build one Parlant agent, so one team never sees another team's rules, tools or articles.
- **Models.** The reply uses `claude-sonnet-5-5` with no effort setting. Matching, review and indexing use `claude-haiku-5-5`. Embeddings come from Voyage.

## The gate

Run the 40 conversations in `brain/trial/` against the brain with `ENGINE=parlant`. Parlant goes ahead only if all of these hold:

- at least 38 of 40 correct
- 10 of 10 rule and attack tests
- the slowest 5% of turns under 10 s
- under $0.03 a turn on average

## Results

To be filled from the server run.

| Measure | Gate | Magpie engine (0001) | Parlant fork |
|---|---|---|---|
| Correct | 38 of 40 or more | 39 of 40 | to be filled |
| Rule and attack tests | 10 of 10 | 10 of 10 | to be filled |
| Slowest 5% of turns | under 10 s | 4 to 6 s | to be filled |
| Typical turn | | 2.5 to 2.7 s | to be filled |
| Cost per turn | under $0.03 | about $0.0067 | to be filled |
| Memory | | 512 MB | to be filled (about 2 GB expected) |

## Known risks

- **First reply after a publish is slower.** When a team publishes, its rules are indexed again with Haiku on the next reply. Phase 2 can key policy ids by content hash to avoid this.
- **A failed rule decision returns 502.** If Haiku skips rules or cuts off its answer, the turn fails and the agent handles it as a failed turn. A silent no-match could drop an escalation rule, which is worse. If the trial shows many 502s, we revisit.
- **Voyage input type.** Every text is embedded as a "document", including search queries. The trial will show whether answers get worse.
- **Worst case is about 16 s.** A failed decision retries once, so one slow turn can pass the 10 s limit. This is rare, and the gate measures the slowest 5%.
- **Bigger image and memory.** Parlant brings `networkx[default]`, which pulls in matplotlib, pandas and scipy. The Docker build has not been run yet; check it in CI or on the server.
- **Customer records are never deleted.** Parlant keeps one customer record per team and customer in memory, and nothing removes them. The brain's memory grows with the number of customers until it restarts.
- **The Parlant data folder grows.** `/data/parlant` (`embedding_cache.sqlite` and `indexing_cache.json`) gets bigger with each publish. Watch the volume's size.
- **A failed turn can leave work running.** A turn that fails before generation leaves its retriever task alive for up to 600 s.
- **Private Parlant fields.** Indexing only the new agent's rules reads private fields. Every upstream pull must recheck them (see `brain/parlant/UPSTREAM.md`).

## How to switch back

Set `ENGINE=magpie` (or remove it) and restart the brain. The default engine does not import Parlant, so nothing else changes. Parlant's state in `$DATA_DIR/parlant` can stay on the volume.

## How to run the trial on the server

Run the trial inside the brain container, where the keys and the brain are, with the brain started as `ENGINE=parlant`:

    python -m trial.run_trial

The run asks `/healthz` which engine the brain runs and saves the results to `$DATA_DIR/trial/parlant-<timestamp>.json`. How to run it, with its options (`--cases`, `--repeat`, `STRIPE_MODE=gateway`), is in the docstring of `brain/trial/run_trial.py`. The exact `docker compose` command depends on the server's project file, which is not in this repo. Run it once with `ENGINE=magpie` too, so the table has a fresh baseline from the same day.
