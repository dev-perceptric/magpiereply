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
- `src/parlant/api/chat/` (50 MB bundled web UI). The only reference is
  `api/app.py` `create_api_app`, which mounts `chat/dist` as static files for
  Parlant's own HTTP app. That app is only built by `bin/server.py` `load_app`,
  which the SDK `Server.__aenter__` path does not call and we never start.
  If something ever builds Parlant's HTTP app, `StaticFiles` will fail on the
  missing `chat/dist` directory.

## Pulling a new release

1. Clone the new tag next to this repo.
2. Diff the old tag against the new one for `src/parlant` and `pyproject.toml`
   (`git diff v4.0.9..<new> -- src/parlant pyproject.toml`).
3. Apply the diff into `brain/parlant`, keeping every `# MagpieReply:` change.
4. Update the tag and commit in this file.
5. Rerun Parlant's offline tests (see the plan, Task 1 Step 4), the brain suite
   and the trial.
