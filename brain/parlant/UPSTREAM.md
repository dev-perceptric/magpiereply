# Upstream: Parlant

- Repository: https://github.com/emcie-co/parlant
- Tag: `v4.0.9`
- Commit: `81f79b7bb4df47569cb70d429bbe5c32d2631925`
- License: Apache-2.0 (`LICENSE`), attribution in `NOTICE`.

## What is here

`src/parlant`, `pyproject.toml`, `LICENSE`, `CHANGELOG.md`, copied from the tag.
`pyproject.toml` has two MagpieReply edits (marked): `readme` dropped and the
`[tool.hatch.build.targets.wheel.force-include]` table (widget files) removed,
because those files are not vendored.

## What was left out

- `tests/`, `docs/`, `examples/`, `widget/`, `scripts/`, `__pycache__`.
- `src/parlant/api/chat/` (50 MB bundled web UI). `api/app.py` `create_api_app`
  mounts `chat/dist` as static files for Parlant's own HTTP app, and
  `Server.__aenter__` builds that app (`start_parlant` → `load_app`) even though
  the brain never serves it. The mount is marked `# MagpieReply:` and passes
  `check_dir=False`, so the missing directory doesn't stop startup.

## Other MagpieReply changes

- `sdk.py` `Server._setup_retrievers`: each agent retriever is set up once (calling it again after adding an agent
  used to add a second hook for every earlier retriever), and its hooks skip other agents' turns (they used to run
  on every agent's turns). `Server._remove_retrievers(agent_id)` removes an agent's retriever hooks;
  `core/retrievers.py` `RetrieverRegistry.unregister_agent` drops its registry entries.

## Pulling a new release

1. Clone the new tag next to this repo.
2. Diff the old tag against the new one for `src/parlant` and `pyproject.toml`
   (`git diff v4.0.9..<new> -- src/parlant pyproject.toml`).
3. Apply the diff into `brain/parlant`, keeping every `# MagpieReply:` change.
4. Update the tag and commit in this file.
5. Rerun Parlant's offline tests (see the plan, Task 1 Step 4), the brain suite
   and the trial.
