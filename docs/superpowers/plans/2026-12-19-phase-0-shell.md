# AI Agent Shell (Phase 0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the AI Agent tab Fin's layout and shared parts before any page gets deeper:
- a sidebar with groups, a version chip and a setup card
- a shared page header
- a Preview panel
- a Get started page
- Deploy pages for each channel type
- version history with roll back
- usage stats (used, solved, handed off) for guidelines, rules and procedures

**Architecture:**
- **Agent:** stores each publish as a numbered release holding a snapshot of every live section. Each customer turn records which guidelines, rules, procedures and sources it used, in `agent.item_uses`. Stats are counted when asked for, from those rows joined to `agent.conversations`.
- **Brain:** reports which guidelines it followed, using the same "Sources:" line it already writes. It also learns a `channel` so email answers read like email.
- **Rails:** adds thin admin-only proxies.
- **Vue:** rebuilds the shell around the existing pages and leaves the page bodies alone, except for a shared header and stats columns.

**Tech Stack:** Agent: TypeScript, Hono, pg, zod, Vitest on real Postgres. Brain: Python 3, FastAPI, pydantic, pytest. App: Rails 7 (RSpec with WebMock), Vue 3 `<script setup>`, Tailwind, Vitest with `@vue/test-utils`.

**Spec:** `docs/superpowers/specs/2026-12-19-ai-agent-train-ui.md`, sections 1 (shell), 2 (Get started), 10 (releases), 12 (Deploy), plus the stats columns from sections 5, 7 and 8. The parent plan is `docs/superpowers/plans/2026-12-19-ai-agent-train-depth.md`, Phase 0.

## Decisions this plan makes (differences from the spec)

1. **Setup steps put "Turn Magpie on for a channel" first.** The Train pages need the team that turning a channel on creates (`agent.teams`; every Train route answers 404 without it). The order is:
   1. Turn on a channel
   2. Add content
   3. Set name and tone
   4. Try Magpie in Preview
   5. Install the chat widget
2. **The empty path `/ai-agent` opens Get started.** Overview moves to `/ai-agent/overview` under Analyze. The route name `ai_agent_overview` keeps its name, so existing links still work.
3. **Stats are counted on request, with no nightly job.** `agent.item_uses` is indexed on `(team_id, kind, used_at)`, and the window is 28 days.
4. **"Testing as" has three choices:** Visitor, Signed-in customer and A real contact. Magpie's audiences (everyone, signed in, visitors) already map to these, so there is no separate "An audience" option.
5. **No "Learn" menu yet.** MagpieReply has no help articles to link to.
6. **`ItemEditorHeader`, `UnsavedBar` and `ScopePills` move to Phase 4.** Their pills need audience, channel and schedule settings on each item, and nothing stores those until then. Phase 0 builds only `ItemStats`, which has data now.
7. **Rolling back** copies the chosen release's snapshot to both live and draft, and records a new release named "Rolled back to version {n}".

## Global Constraints

- No `enterprise/` code. New user-facing copy says MagpieReply or Magpie. Keep `X-Chatwoot-*`, `$chatwoot` and `ChatwootApp` names.
- Colors only through Tailwind tokens (`n-brand`, `n-blue-*`, `n-teal-*`, `n-amber-*`, `n-ruby-*`, `n-slate-*`); no new hex values. Dashboard font Geist.
- **Use icons and logos generously (Vincent, 2026-12-19).** Every button, menu item, row, tab, pill, stage card, empty state and section heading added or changed in this phase carries an icon. Every third-party app is shown with its brand logo (`i-logos-*`, e.g. `i-logos-shopify`, `i-logos-stripe`, `i-logos-notion-icon`, `i-logos-zendesk-icon`, `i-logos-intercom-icon`, `i-logos-confluence`, `i-logos-linear-icon`, `i-logos-hubspot`, `i-logos-google-drive`, `i-logos-github-icon`). Where this plan names no icon, pick a fitting Lucide one and check that it exists in `@iconify-json/lucide` 1.2.82. Icons are decorative (`aria-hidden="true"`) unless the button has no text, in which case the button gets an `aria-label`.
- Icons are Lucide class names written `<span class="i-lucide-… size-4" aria-hidden="true" />` or passed as `icon` to `components-next/button/Button.vue`. Every icon named here exists in `@iconify-json/lucide` 1.2.82.
- Vue: `<script setup>` first, PascalCase components, `defineProps` with types, Tailwind only (no scoped CSS, no inline styles), logical utilities (`ms`, `me`, `ps`, `pe`, `start`, `end`), `reset-base list-none` on every `ul`.
- User-facing strings go through i18n: frontend `app/javascript/dashboard/i18n/locale/en/aiAgent.json` under `AI_AGENT`, backend `config/locales/en.yml`. English files only.
- Rails: strong params, no raw SQL, compact `class Foo::Bar`, RuboCop limits; do not disable cops. AI Agent controllers inherit `Api::V1::Accounts::AiAgents::BaseController` (admin only).
- Agent migrations are hand-numbered SQL in `agent/src/db/migrations/`; the next is `015`.
- Agent internal routes stay behind `INTERNAL_API_KEY`. Agent tests use `agent/test/helpers.ts` (`freshDb`, `createTestTeam`, `internalApp`, `internalCall`).
- Team text reaches the model only inside the existing fences. Guideline ids sent to the brain are short labels (`G1`, `G2`…), never team text.
- Conventional Commits, no Claude lines in commit messages.
- Monthly bill: this phase adds no servers and no paid calls ($0 at Beta and Growth). The brain's "Sources:" line grows by a few tokens per answer, which is under $1 a month at Growth (check).

## Review Focus

1. **Rolling back to a release made before a section existed.** For example, version 1 had no `procedures` row and today's live copy has procedures. After the roll back, procedures read as their defaults (empty) in both live and draft, and the Publish bar shows nothing unpublished. Test: Task 1, `rollback removes sections the release did not have`.
2. **Two admins publish at the same moment.** Both publishes succeed, with numbers 1 and 2 and no duplicate-key error. Test: Task 1, `two publishes at once get different numbers`.
3. **The model writes a guideline label that does not exist** (`G9` when there are 3 guidelines) or writes it in lowercase (`g2`). Unknown labels are dropped. Case is ignored. The reply text never contains the "Sources:" line. Test: Task 2, `unknown and lowercase guideline labels`.
4. **A team with zero conversations, or items never used.** The stats answer `used: 0`, with `solved` and `handed_off` as `null`. The table shows "--" and never "NaN%". Tests: Task 3, `stats for an unused item are zero and null`; Task 12, `shows -- for an item with no uses`.
5. **An account with no inboxes of a channel type, or no inboxes at all.** The sidebar's Deploy group lists only the types the account has. With no inboxes it shows one "Channels" link to Settings › Inboxes. An unknown `:channel` in the URL redirects to Get started. Tests: Task 6, `lists only the channel types the account has` and `shows a settings link when there are no inboxes`; Task 10, `unknown channel redirects`.

---

## File map

**Agent (`agent/`)**

| File | Responsibility |
|---|---|
| `src/db/migrations/015_releases_and_uses.sql` (new) | `agent.releases`, `agent.item_uses` |
| `src/train/releases.ts` (new) | Publish with a release, list releases, roll back |
| `src/train/sections.ts` | `publishTrain` moves to `releases.ts`; keep `UNPUBLISHED` exported |
| `src/train/routes.ts` | `POST /publish` takes `note`, `by`; `GET /releases`; `POST /releases/:number/rollback` |
| `src/uses.ts` (new) | `recordUses`, `itemStats` |
| `src/setup.ts` (new) | `setupFor`, `deploySummaryFor` |
| `src/internal.ts` | Mount `GET /accounts/:id/stats/:kind`, `/setup`, `/deploy`; preview takes `channel` |
| `src/overview.ts` | Export `solvedSql` (the existing `solved()`) |
| `src/train/for-brain.ts` | Send each guideline's `id` |
| `src/brain.ts` | `BrainTurnRequest.channel`, `BrainTurnResult.guidance` |
| `src/jobs/turn.ts` | Pass `channel`; call `recordUses` after the rule step and after the brain step |
| `src/preview.ts` | `PreviewInput.channel`; return `guidance` titles |

**Brain (`brain/`)**

| File | Responsibility |
|---|---|
| `magpie_brain/train.py` | `GuidanceLine.id`; render `[G{n}]` labels |
| `magpie_brain/engine.py` | Instruction line, `split_sources` returns guideline ids, `channel` |

**Rails**

| File | Responsibility |
|---|---|
| `app/services/magpie/train_client.rb` | `publish_train(account_id, note:, by:)`, `releases`, `rollback_release`, `item_stats`, `setup`, `deploy_summary` |
| `app/controllers/api/v1/accounts/ai_agents/train_sections_controller.rb` | `publish` passes `note` and the user's name |
| `app/controllers/api/v1/accounts/ai_agents/releases_controller.rb` (new) | `index`, `rollback` |
| `app/controllers/api/v1/accounts/ai_agents/stats_controller.rb` (new) | `show` |
| `app/controllers/api/v1/accounts/ai_agents/setups_controller.rb` (new) | `show`, adding the widget step |
| `app/controllers/api/v1/accounts/ai_agents/deploys_controller.rb` (new) | `show` |
| `config/routes.rb` | The four new resources |
| `spec/requests/api/v1/accounts/ai_agent_shell_spec.rb` (new) | Request specs |

**Vue (`app/javascript/dashboard/`)**

| File | Responsibility |
|---|---|
| `api/aiAgent.js` | `releases`, `rollbackRelease`, `itemStats`, `setup`, `deploySummary`; `publishTrain(note)`; `preview({… channel})` |
| `routes/dashboard/aiAgent/aiAgent.routes.js` | New routes |
| `routes/dashboard/aiAgent/constants/channelGroups.js` (new) | Inbox type → group, `groupsFor(inboxes)` |
| `routes/dashboard/aiAgent/composables/useNavCollapse.js` (new) | Folded groups and sidebar collapse, kept in `localStorage` |
| `routes/dashboard/aiAgent/components/AgentNav.vue` | Grouped sidebar |
| `routes/dashboard/aiAgent/components/VersionChip.vue` (new) | Live / Draft chip |
| `routes/dashboard/aiAgent/components/SetupCard.vue` (new) | "Continue setup n/5" |
| `routes/dashboard/aiAgent/components/AgentPageHeader.vue` (new) | Shared header |
| `routes/dashboard/aiAgent/components/IntroBanner.vue` (new) | Dismissible intro |
| `routes/dashboard/aiAgent/components/TryPanel.vue` → `PreviewPanel.vue` (rename) | Preview |
| `routes/dashboard/aiAgent/components/PreviewTimeline.vue` (new) | "What Magpie did" tab |
| `routes/dashboard/aiAgent/components/PublishDialog.vue` (new) | Version note |
| `routes/dashboard/aiAgent/components/ItemStats.vue` (new) | Used / Solved / Handed off cells |
| `routes/dashboard/aiAgent/components/DeployStage.vue` (new) | One stage card of the Deploy flow |
| `routes/dashboard/aiAgent/pages/GetStarted.vue` (new) | Setup checklist |
| `routes/dashboard/aiAgent/pages/Deploy.vue` (new) | Deploy page for one channel type; replaces `Channels.vue` |
| `routes/dashboard/aiAgent/pages/Versions.vue` (new) | Version history |
| `routes/dashboard/aiAgent/AgentLayout.vue` | Wire everything |
| Every page in `pages/` | Use `AgentPageHeader` in place of its own `<h1>` |
| `i18n/locale/en/aiAgent.json` | New strings |
| `routes/dashboard/aiAgent/specs/*.spec.js` | Specs as named in each task |

---

### Task 1: Releases (agent)

**Files:**
- Create: `agent/src/db/migrations/015_releases_and_uses.sql`, `agent/src/train/releases.ts`, `agent/test/releases.test.ts`
- Modify: `agent/src/train/sections.ts`, `agent/src/train/routes.ts`, `agent/test/train-routes.test.ts`

**Interfaces:**
- Produces:
  - `type Release = { number: number; note: string; sections: SectionName[]; by: string | null; rolledBackFrom: number | null; createdAt: string }`
  - `publishTrain(db: Db, teamId: number, options: { note: string; by: string | null }): Promise<{ sections: SectionName[]; release: Release | null }>`. `release` is `null` when nothing changed.
  - `listReleases(db: Db, teamId: number, limit = 50): Promise<Release[]>`, newest first.
  - `rollbackTo(db: Db, teamId: number, number: number, by: string | null): Promise<Release | 'missing'>`
  - Routes under `/internal/accounts/:accountId/train`:
    - `POST /publish` with body `{ note?: string (≤300), by?: string (≤100) }`. It answers `{ published: SectionName[], unpublished: [], release: ReleaseJson | null }`.
    - `GET /releases` answers `{ releases: ReleaseJson[], live: number | null }`.
    - `POST /releases/:number/rollback` with body `{ by?: string }`. It answers `{ release: ReleaseJson }`, or 404 `{ error: "That version doesn't exist." }`.
  - `ReleaseJson = { number, note, sections, by, rolled_back_from, created_at }`.

- [ ] **Step 1: Write the migration**

```sql
-- Every publish is a numbered release that keeps a copy of every live section, so a team can roll back.
create table agent.releases (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  number integer not null,
  note text not null default '',
  sections text[] not null,
  snapshot jsonb not null,
  published_by text,
  rolled_back_from integer,
  created_at timestamptz not null default now(),
  unique (team_id, number)
);

-- What each customer turn used, for the Used / Solved / Handed off columns.
create table agent.item_uses (
  id bigserial primary key,
  team_id bigint not null references agent.teams (id) on delete cascade,
  conversation_id bigint not null,
  kind text not null check (kind in ('guidance', 'rule', 'procedure', 'source')),
  item_id text not null,
  used_at timestamptz not null default now()
);
create index item_uses_team_kind_idx on agent.item_uses (team_id, kind, used_at);
```

`snapshot` is `{ [section]: value }` holding every live row after the publish.

- [ ] **Step 2: Write the failing tests in `agent/test/releases.test.ts`**

```ts
it('publishing makes release 1 with the changed sections and a snapshot', async () => {
  await saveSection(db, teamId, 'basics', BASICS, null);
  const { sections, release } = await publishTrain(db, teamId, { note: 'First', by: 'Ana' });
  expect(sections).toEqual(['basics']);
  expect(release).toMatchObject({ number: 1, note: 'First', sections: ['basics'], by: 'Ana', rolledBackFrom: null });
});

it('publishing with nothing changed makes no release', async () => {
  expect((await publishTrain(db, teamId, { note: '', by: null })).release).toBeNull();
  expect(await listReleases(db, teamId)).toEqual([]);
});

it('two publishes at once get different numbers', async () => {
  await saveSection(db, teamId, 'basics', BASICS, null);
  const guidance = await getSection(db, teamId, 'draft', 'guidance');
  await saveSection(db, teamId, 'guidance', { items: [GUIDELINE] }, guidance.updatedAt);
  const results = await Promise.all([
    publishTrain(db, teamId, { note: 'a', by: null }),
    publishTrain(db, teamId, { note: 'b', by: null }),
  ]);
  const numbers = results.map(result => result.release?.number).filter(Boolean);
  expect(new Set(numbers).size).toBe(numbers.length);
});

it('rollback restores live and draft and records a new release', async () => {
  await saveSection(db, teamId, 'basics', BASICS, null);
  await publishTrain(db, teamId, { note: '', by: null });
  const draft = await getSection(db, teamId, 'draft', 'basics');
  await saveSection(db, teamId, 'basics', { ...BASICS, name: 'Bo' }, draft.updatedAt);
  await publishTrain(db, teamId, { note: '', by: null });
  const release = await rollbackTo(db, teamId, 1, 'Ana');
  expect(release).toMatchObject({ number: 3, note: 'Rolled back to version 1', rolledBackFrom: 1 });
  expect((await getSection(db, teamId, 'live', 'basics')).value.name).toBe('Pip');
  expect((await getSection(db, teamId, 'draft', 'basics')).value.name).toBe('Pip');
  expect(await unpublishedSections(db, teamId)).toEqual([]);
});

it('rollback removes sections the release did not have', async () => {
  await saveSection(db, teamId, 'basics', BASICS, null);
  await publishTrain(db, teamId, { note: '', by: null });
  await saveSection(db, teamId, 'procedures', { items: [] }, null);
  await publishTrain(db, teamId, { note: '', by: null });
  await rollbackTo(db, teamId, 1, null);
  expect((await getSection(db, teamId, 'live', 'procedures')).updatedAt).toBeNull();
  expect((await getSection(db, teamId, 'draft', 'procedures')).updatedAt).toBeNull();
});

it('rollback to a missing number answers missing', async () => {
  expect(await rollbackTo(db, teamId, 9, null)).toBe('missing');
});
```

Add these to `agent/test/train-routes.test.ts`:
- `publish takes a note and answers the release` (status 200, `body.release.number === 1`, `body.release.note === 'Hi'`)
- `publish rejects a note over 300 characters` (422)
- `GET releases lists newest first with the live number`
- `rollback of a missing version answers 404`

- [ ] **Step 3: Run the tests and check they fail**

Run: `cd agent && npm test -- releases train-routes`
Expected: FAIL, `publishTrain` takes the wrong arguments and `releases.ts` doesn't exist.

- [ ] **Step 4: Implement `agent/src/train/releases.ts`**

- Move `publishTrain` out of `sections.ts` and export `UNPUBLISHED` from `sections.ts`.
- **Publishing:** inside the same transaction as the copy, take `pg_advisory_xact_lock(7_002, teamId)`. Then copy the changed sections. Then read every live row into the snapshot. Then insert a release numbered `coalesce(max(number), 0) + 1`.
- **Rolling back:** take the same lock. Upsert every snapshot section into both `live` and `draft`. Delete the `live` and `draft` rows of sections not in the snapshot. Insert the new release with `sections` = the sections whose live value changed.
- Update the existing callers of `publishTrain` (the `/publish` route and tests) to the new signature.

- [ ] **Step 5: Add the three routes in `agent/src/train/routes.ts`.** Use zod bodies `{ note: z.string().max(300).default(''), by: z.string().max(100).nullable().default(null) }` and `{ by: z.string().max(100).nullable().default(null) }`. `:number` is `z.coerce.number().int().positive()`, and a bad value answers 422.

- [ ] **Step 6: Run the tests and check they pass**

Run: `cd agent && npm test -- releases train-routes`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add agent/src/db/migrations/015_releases_and_uses.sql agent/src/train agent/test
git commit -m "feat(agent): number each publish as a release and roll back"
```

---

### Task 2: The brain names the guidelines it followed, and writes email answers

**Files:**
- Modify: `brain/magpie_brain/train.py`, `brain/magpie_brain/engine.py`, `brain/tests/test_train.py`, `brain/tests/test_engine.py`

**Interfaces:**
- Produces:
  - `GuidanceLine.id: str | None = None` (max 100 characters).
  - `team_block` renders each guideline as `- [G{n}] {title}: {text}`. `n` counts from 1 across all guidelines, in the order given.
  - `TurnRequest.channel: Literal["chat", "email"] = "chat"`.
  - The turn result gains `"guidance": list[str]`: the `id`s of the guidelines named in the Sources line, in order, without duplicates. Lines without an `id` are left out.
  - `split_sources(reply: str, hits: list[Hit], guidance: list[GuidanceLine]) -> tuple[str, list[dict], list[str]]`.

- [ ] **Step 1: Write the failing tests**

```python
def test_team_block_labels_guidelines_in_order():
    block = team_block(Train(guidance=[
        GuidanceLine(id="a", category="spam", title="Crypto", text="Spam."),
        GuidanceLine(id="b", category="other", title="Sorry", text="Once."),
    ]))
    assert "- [G1] Crypto: Spam." in block
    assert "- [G2] Sorry: Once." in block

def test_split_sources_returns_guideline_ids():
    lines = [GuidanceLine(id="a", category="other", title="T", text="x"), GuidanceLine(id="b", category="other", title="U", text="y")]
    reply, sources, guidance = split_sources("Hi.\nSources: 12, G2", [hit("12")], lines)
    assert reply == "Hi."
    assert [s["id"] for s in sources] == ["12"]
    assert guidance == ["b"]

def test_unknown_and_lowercase_guideline_labels():
    lines = [GuidanceLine(id="a", category="other", title="T", text="x")]
    reply, _, guidance = split_sources("Hi.\nSources: g1, G9, G1", [], lines)
    assert reply == "Hi."
    assert guidance == ["a"]

def test_email_channel_adds_the_email_style_line(fake_client):
    # Uses the existing fake Anthropic client fixture in test_engine.py
    run(TurnRequest(..., channel="email"))
    assert EMAIL_STYLE in system_text(fake_client.last_call)
    assert "Keep chat replies short" not in system_text(fake_client.last_call)
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `cd brain && pytest tests/test_train.py tests/test_engine.py -q`
Expected: FAIL

- [ ] **Step 3: Implement**

- In `INSTRUCTIONS`, change the Sources sentence to:

  ```
  End every answer with one last line naming the articles you used by id and the team guidelines you followed by their label, like "Sources: 12, 40, G2", or "Sources: none".
  ```

- Move `Keep chat replies short: two to four sentences.` out of `INSTRUCTIONS` into `CHAT_STYLE`. Add:

  ```
  EMAIL_STYLE = "This is an email. Greet the customer by name if you know it, answer in short paragraphs, and sign off with your name."
  ```

  Pick one of the two by `request.channel` and put it right after `INSTRUCTIONS` in the system blocks.
- In `split_sources`, match `G\d+` case-insensitively against the labels from `team_block`'s order, and treat other tokens as article ids.

- [ ] **Step 4: Run the tests and check they pass**

Run: `cd brain && pytest -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add brain
git commit -m "feat(brain): report the guidelines a reply followed and write email answers for email"
```

---

### Task 3: Record what each turn used, and count it (agent)

**Files:**
- Create: `agent/src/uses.ts`, `agent/test/uses.test.ts`
- Modify: `agent/src/overview.ts`, `agent/src/brain.ts`, `agent/src/train/for-brain.ts`, `agent/src/jobs/turn.ts`, `agent/src/preview.ts`, `agent/src/internal.ts`, `agent/test/turn.test.ts`, `agent/test/preview.test.ts`

**Interfaces:**
- Consumes: `agent.item_uses` (Task 1), the brain's `guidance` and `channel` (Task 2).
- Produces:
  - `type UseKind = 'guidance' | 'rule' | 'procedure' | 'source'`
  - `recordUses(db: Db, teamId: number, conversationId: number, uses: Array<{ kind: UseKind; itemId: string }>): Promise<void>`. It writes one row per distinct `(kind, itemId)`.
  - `itemStats(db: Db, teamId: number, kind: UseKind, days = 28): Promise<Record<string, { used: number; solved: number | null; handed_off: number | null }>>`.
    - `used` counts distinct conversations.
    - `solved` and `handed_off` are whole percentages of those conversations, or `null` when `used` is 0.
  - `GET /internal/accounts/:accountId/stats/:kind` answers `{ items: Record<id, Stat>, days: 28 }`. An unknown kind answers 422.
  - `export const solvedSql = (alias = '') => string` in `overview.ts`. This is the existing `solved()`, renamed and exported.
  - `BrainTurnRequest.channel?: 'chat' | 'email'`; `BrainTurnResult.guidance?: string[]`.
  - `TrainForBrain.guidance[n].id: string`.
  - `PreviewInput.channel: 'chat' | 'email'`; `PreviewResult.guidance: Array<{ title: string }>`.

- [ ] **Step 1: Write the failing tests**

In `agent/test/uses.test.ts`:
- `records each item once per call`: call `recordUses` with a duplicate pair, then expect 1 row.
- `stats count conversations and their outcomes`: three conversations use `g1`. One is solved (`resolved_at` set, `auto_replies` 1, no person, not handed off), one is handed off and one is open. Expect `{ g1: { used: 3, solved: 33, handed_off: 33 } }`.
- `stats for an unused item are zero and null`: `itemStats` for a kind with no rows answers `{}`. The page fills in missing ids as `{ used: 0, solved: null, handed_off: null }`, and Task 12 tests that.
- `stats leave out uses older than 28 days`.

In `agent/test/turn.test.ts`:
- `records the guidelines, procedure and sources a reply used`: the fake brain returns `guidance: ['g1']`, `procedure: { id: 'p1' }` and `sources: [{ id: '12' }]`. Expect 3 rows.
- `records the rule that matched`: Expect 1 `rule` row with the rule id.
- `sends channel email for an email inbox`: `conversation.meta.channel = 'Channel::Email'` means the brain got `channel: 'email'`.

In `agent/test/preview.test.ts`:
- `preview passes the channel and returns guideline titles`.
- `preview never records uses`.

- [ ] **Step 2: Run the tests and check they fail**

Run: `cd agent && npm test -- uses turn preview`
Expected: FAIL

- [ ] **Step 3: Implement**

- **`uses.ts`:** one `insert … select distinct from unnest($3::text[], $4::text[])`. Stats come from one query that joins `agent.item_uses` to `agent.conversations` on `(team_id, conversation_id)`, filtered to `used_at > now() - make_interval(days => $3)`, grouped by `item_id`, with `count(distinct)` and the `solvedSql('c.')` filter.
- **`for-brain.ts`:** send `id` for each enabled guideline.
- **`turn.ts`:** call `recordUses` right after the `escalation` step when a rule matched, and right after the `brain` step otherwise. Pass `channel: conversation.meta.channel === EMAIL_CHANNEL ? 'email' : 'chat'`.
- **`preview.ts`:** pass `channel`. Map `result.guidance` ids to titles from the same guidance section (`state`) it sent. Never call `recordUses`.
- **`internal.ts`:** the preview body accepts `channel: z.enum(['chat', 'email']).default('chat')`.

- [ ] **Step 4: Run the tests and check they pass**

Run: `cd agent && npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent
git commit -m "feat(agent): record what each turn used and serve used, solved and handed-off stats"
```

---

### Task 4: Setup and Deploy summaries (agent)

**Files:**
- Create: `agent/src/setup.ts`, `agent/test/setup.test.ts`
- Modify: `agent/src/internal.ts`

**Interfaces:**
- Produces:
  - `setupFor(db: Db, teamId: number): Promise<{ channel_on: boolean; content: boolean; tone: boolean; preview: boolean }>`
    - `channel_on`: any `agent.inbox_settings` row for the team with `mode <> 'off'`.
    - `content`: any `agent.knowledge_sources` with `use_for_magpie and status = 'ready'`, or any `agent.portals` with `use_for_magpie and articles > 0`.
    - `tone`: a `live` `basics` row exists in `agent.train_sections`.
    - `preview`: any `agent.usage` row with `kind = 'preview'`.
  - `deploySummaryFor(db: Db, teamId: number): Promise<{ content: { websites: number; files: number; snippets: number; imports: number; articles: number }; guidance: number; rules: number; procedures: number }>`
    - Content counts only sources with `use_for_magpie`. `articles` is the sum over portals with `use_for_magpie`.
    - `guidance`, `rules` and `procedures` count enabled items in the live sections.
  - `GET /internal/accounts/:accountId/setup` answers `{ steps: … }`.
  - `GET /internal/accounts/:accountId/deploy` answers the summary.
  - Both answer 404 for an account without a team, like `/overview`.

- [ ] **Step 1: Write the failing tests**
  - `a new team has no steps done`
  - `each step turns done on its own fact`: one test per step, setting only that fact.
  - `deploy summary counts only what Magpie uses`: an off source, a disabled guideline and a draft-only procedure are all left out.
  - `both routes answer 404 without a team`

- [ ] **Step 2: Run and check they fail.** Run: `cd agent && npm test -- setup`. Expected: FAIL.

- [ ] **Step 3: Implement `setup.ts` and mount the two routes in `internal.ts`** next to `/overview`, using the same account lookup.

- [ ] **Step 4: Run and check they pass.** Run: `cd agent && npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add agent
git commit -m "feat(agent): setup steps and deploy summary for the AI Agent shell"
```

---

### Task 5: Rails proxies

**Files:**
- Create:
  - `app/controllers/api/v1/accounts/ai_agents/releases_controller.rb`
  - `app/controllers/api/v1/accounts/ai_agents/stats_controller.rb`
  - `app/controllers/api/v1/accounts/ai_agents/setups_controller.rb`
  - `app/controllers/api/v1/accounts/ai_agents/deploys_controller.rb`
  - `spec/requests/api/v1/accounts/ai_agent_shell_spec.rb`
- Modify: `app/services/magpie/train_client.rb`, `app/controllers/api/v1/accounts/ai_agents/train_sections_controller.rb`, `config/routes.rb`, `config/locales/en.yml`, `spec/requests/api/v1/accounts/ai_agent_train_spec.rb`

**Interfaces:**
- Consumes: the agent routes from Tasks 1, 3 and 4.
- Produces these routes under `/api/v1/accounts/:account_id/ai_agent`:

  | Route | Behaviour |
  |---|---|
  | `POST train/publish` | Body `{ note }`. Rails sends `by: Current.user.available_name`. |
  | `GET releases` | Passes the agent's answer through. |
  | `POST releases/:number/rollback` | Passes `by`. A 404 reaches the person as `I18n.t('magpie.ai_agent.release_missing')` = "That version doesn't exist." |
  | `GET stats/:kind` | `kind` must be one of `guidance rule procedure source`; anything else is a 404 without calling the agent. |
  | `GET setup` | Agent steps, plus `widget`: true when any conversation in this account came in on a `Channel::WebWidget` inbox (`Current.account.conversations.joins(:inbox).where(inboxes: { channel_type: 'Channel::WebWidget' }).exists?`). |
  | `GET deploy` | Passes the agent's answer through. |

  - `TrainClient` methods: `publish_train(account_id, note:, by:)`, `releases(account_id)`, `rollback_release(account_id, number, by:)`, `item_stats(account_id, kind)`, `setup(account_id)`, `deploy_summary(account_id)`.

- [ ] **Step 1: Write the failing request specs**, in the style of `ai_agent_train_spec.rb` (WebMock stubs on `http://agent-api:8080/internal/...`):
  - `refuses each new route for agents who are not administrators` (401)
  - `publish passes the note and the admin's name`
  - `lists releases`
  - `rollback answers 404 with the sentence for a missing version`
  - `stats refuses an unknown kind without calling the agent`
  - `setup adds widget true after a website conversation`
  - `setup adds widget false without one`
  - `deploy passes the summary through`

- [ ] **Step 2: Run and check they fail.** Run: `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_shell_spec.rb spec/requests/api/v1/accounts/ai_agent_train_spec.rb`. Expected: FAIL.

- [ ] **Step 3: Implement the controllers, client methods and routes.** Add these to the `resource :ai_agent` block in `config/routes.rb`:

```ruby
resources :releases, only: [:index], controller: 'ai_agents/releases', param: :number do
  post :rollback, on: :member
end
get 'stats/:kind', to: 'ai_agents/stats#show'
resource :setup, only: [:show], controller: 'ai_agents/setups'
resource :deploy, only: [:show], controller: 'ai_agents/deploys'
```

- [ ] **Step 4: Run, then lint.** Run: the same rspec command, then `bundle exec rubocop app/controllers/api/v1/accounts/ai_agents app/services/magpie/train_client.rb config/routes.rb`. Expected: PASS, no offenses.

- [ ] **Step 5: Commit**

```bash
git add app config spec
git commit -m "feat(ai-agent): proxy releases, stats, setup and deploy summary"
```

---

### Task 6: Sidebar with groups, version chip and setup card

**Files:**
- Create:
  - `routes/dashboard/aiAgent/pages/Placeholder.vue` (one line; Tasks 9 to 11 replace its uses, Task 11 deletes it)
  - `routes/dashboard/aiAgent/constants/channelGroups.js`
  - `routes/dashboard/aiAgent/composables/useNavCollapse.js`
  - `routes/dashboard/aiAgent/components/VersionChip.vue`
  - `routes/dashboard/aiAgent/components/SetupCard.vue`
  - `routes/dashboard/aiAgent/specs/channelGroups.spec.js`
  - `routes/dashboard/aiAgent/specs/SetupCard.spec.js`
- Modify:
  - `api/aiAgent.js`
  - `routes/dashboard/aiAgent/aiAgent.routes.js`
  - `routes/dashboard/aiAgent/components/AgentNav.vue`
  - `routes/dashboard/aiAgent/AgentLayout.vue`
  - `i18n/locale/en/aiAgent.json`
  - `routes/dashboard/aiAgent/specs/AgentNav.spec.js`
  - `routes/dashboard/aiAgent/specs/AgentLayout.spec.js`
  - `api/specs/aiAgent.spec.js`

(All paths are under `app/javascript/dashboard/`.)

**Interfaces:**
- Consumes: the Rails routes from Task 5.
- Produces:
  - **`api/aiAgent.js`:**
    - `setup()` → GET `setup`
    - `deploySummary()` → GET `deploy`
    - `releases()` → GET `releases`
    - `rollbackRelease(number)` → POST `releases/:number/rollback`
    - `itemStats(kind)` → GET `stats/:kind`
    - `publishTrain(note = '')` → POST `train/publish` with `{ note }`
  - **`channelGroups.js`:**
    - `CHANNEL_GROUPS = ['chat', 'email', 'whatsapp', 'social', 'sms']`
    - `groupOf(inbox)`:

      | Inbox type | Group |
      |---|---|
      | `Channel::WebWidget`, `Channel::Api` | `chat` |
      | `Channel::Email` | `email` |
      | `Channel::Whatsapp`, and `Channel::TwilioSms` with `medium === 'whatsapp'` | `whatsapp` |
      | `Channel::FacebookPage`, `Channel::Instagram`, `Channel::Tiktok`, `Channel::TwitterProfile`, `Channel::Telegram`, `Channel::Line` | `social` |
      | `Channel::Sms`, and other `Channel::TwilioSms` | `sms` |

    - `groupsFor(inboxes) → Array<{ key, inboxes }>`, in `CHANNEL_GROUPS` order, without empty groups.
    - `GROUP_ICONS`:

      | Group | Icon |
      |---|---|
      | `chat` | `i-lucide-message-circle` |
      | `email` | `i-lucide-mail` |
      | `whatsapp` | `i-lucide-phone` |
      | `social` | `i-lucide-users` |
      | `sms` | `i-lucide-message-square` |

  - **`useNavCollapse()`** returns `{ isFolded(groupKey): boolean, toggle(groupKey), isCollapsed: Ref<boolean>, toggleSidebar() }`. It keeps state in `localStorage` keys `magpie-nav-folded` (a JSON array) and `magpie-nav-collapsed`.
  - **Routes:**

    | Path | Route name / behaviour |
    |---|---|
    | `''` | `ai_agent_get_started` (component from Task 9) |
    | `overview` | `ai_agent_overview` |
    | `deploy/:channel` | `ai_agent_deploy` (component from Task 10) |
    | `versions` | `ai_agent_versions` (component from Task 11) |
    | `channels` | redirects to `ai_agent_deploy` with the first group the account has, else `ai_agent_get_started` |

    Tasks 9 to 11 replace the placeholders. Until then, point the new routes at a one-line `pages/Placeholder.vue` and delete it in Task 11.
  - **`AgentNav` props:** `badges`, `unpublishedSections`, `channelStatus: Record<groupKey, 'live' | 'draft' | 'off'>`, `channelGroups: string[]`.
  - **`VersionChip` props:** `unpublishedCount: number`. It emits nothing and links to `ai_agent_versions`.
  - **`SetupCard` props:** `steps: Array<{ key, done }>`. It hides itself when every step is done.

- [ ] **Step 1: Write the failing specs**

`AgentNav.spec.js`. Replace the old order test with:

```js
it('shows Get started, then Train, Test, Deploy and Analyze groups', () => {
  const wrapper = mountNav({}, [], { channelGroups: ['chat', 'email'] });
  expect(wrapper.findAll('button[aria-expanded]').map(b => b.text())).toEqual(['Train', 'Test', 'Deploy', 'Analyze']);
  expect(links(wrapper)).toEqual([
    'ai_agent_get_started', 'ai_agent_content', 'ai_agent_data', 'ai_agent_guidance', 'ai_agent_attributes',
    'ai_agent_escalation', 'ai_agent_procedures', 'ai_agent_tests', 'ai_agent_deploy', 'ai_agent_deploy',
    'ai_agent_overview', 'ai_agent_performance',
  ]);
});
it('every link has an icon', ...);              // each router-link contains a span[class*="i-lucide-"]
it('folding a group hides its links and remembers it', ...); // click Train, links gone, localStorage has ["TRAIN"]
it('lists only the channel types the account has', ...);    // channelGroups ['email'] → one Deploy link, to { name: 'ai_agent_deploy', params: { channel: 'email' } }
it('shows a settings link when there are no inboxes', ...); // channelGroups [] → link text "Channels", to settings_inbox_list
it('marks a live channel with a teal dot and a draft one with amber', ...);
```

`channelGroups.spec.js` covers every row of `groupOf`, and `groupsFor` order and empty groups.

`SetupCard.spec.js`:
- `shows done count and the next step`: 2 of 5 done shows "2/5" and "Next: Set name and tone".
- `hides when all five are done`.
- `Continue goes to Get started`.

- [ ] **Step 2: Run and check they fail.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/AgentNav.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/channelGroups.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/SetupCard.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement the sidebar**

- **Group headings:** `button`s with `aria-expanded`, a group icon (`GROUP_ICONS` in the nav: Train `i-lucide-book-open`, Test `i-lucide-flask-conical`, Deploy `i-lucide-rocket`, Analyze `i-lucide-chart-no-axes-column`) and a chevron (`i-lucide-chevron-down`, or `i-lucide-chevron-right` when folded).
- **Children:** indented `ps-8` with a `border-s border-n-weak` guide line. Every child keeps an icon (Content `i-lucide-book-open`, Data `i-lucide-database`, Guidance `i-lucide-compass`, Attributes `i-lucide-tags`, Escalation `i-lucide-arrow-up-right`, Procedures `i-lucide-list-checks`, Tests `i-lucide-flask-conical`, Overview `i-lucide-layout-dashboard`, Performance `i-lucide-chart-line`, Deploy links their `GROUP_ICONS`). The active child gets `bg-n-alpha-2 font-medium border-s-2 border-n-brand`.
- **Group contents:**

  | Group | Links |
  |---|---|
  | Test | Tests |
  | Deploy | One link per group, with its label (`AI_AGENT.NAV.DEPLOY_GROUPS.CHAT` …) and a status dot `size-2 rounded-full`: `bg-n-teal-9` live, `bg-n-amber-9` draft, `bg-n-slate-7` off |
  | Analyze | Overview, Performance |

- **Get started:** sits above the groups with `i-lucide-circle-play`.
- **Badges and the unpublished blue dot:** keep working as before.

- [ ] **Step 4: Implement `VersionChip` and `SetupCard`**

`VersionChip`:
- `i-lucide-git-branch`, plus either "Live" with a teal dot, or "Draft · {n} changes" with a blue dot.
- It is a `router-link` to `ai_agent_versions`.

`SetupCard`:
- Container: `rounded-xl outline outline-1 outline-n-blue-6 bg-n-solid-1 p-3`.
- Title "Continue setup" with "{done}/5" at the end.
- "Next: {label}".
- A `Button` "Continue" (`variant="outline" color="slate" size="sm"`).
- Step labels, keyed by step:

  | Key | Label |
  |---|---|
  | `channel_on` | "Turn Magpie on for a channel" |
  | `content` | "Add content" |
  | `tone` | "Set name and tone" |
  | `preview` | "Try Magpie in Preview" |
  | `widget` | "Install the chat widget" |

- [ ] **Step 5: Wire `AgentLayout.vue`**

- Load `setup()` alongside `overview()` and `train()` in `loadNeeds`.
- Compute `channelStatus` from `agent.inboxes` and the store's inboxes using `groupsFor`. A group is `live` if any of its inboxes is `auto`, `draft` if any is `draft`, else `off`.
- Put `VersionChip` above `AgentNav` and `SetupCard` at the bottom of the `aside` (`mt-auto`; make the aside a flex column).
- Let `needsSetup` through on `ai_agent_get_started` and `ai_agent_deploy` as well as the old channels route. Its action button now goes to `ai_agent_get_started`.

- [ ] **Step 6: Run the specs and check they pass**, including `AgentLayout.spec.js` and `api/specs/aiAgent.spec.js` updated for the new methods. Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/specs/aiAgent.spec.js`. Expected: PASS.

- [ ] **Step 7: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/aiAgent.js
git add app/javascript/dashboard
git commit -m "feat(ai-agent): grouped sidebar with version chip and setup card"
```

---

### Task 7: Shared page header and intro banner

**Files:**
- Create: `routes/dashboard/aiAgent/components/AgentPageHeader.vue`, `routes/dashboard/aiAgent/components/IntroBanner.vue`, `routes/dashboard/aiAgent/specs/AgentPageHeader.spec.js`
- Modify: every page in `routes/dashboard/aiAgent/pages/`, `AgentLayout.vue`, `i18n/locale/en/aiAgent.json`, the page specs that look for `h1`

**Interfaces:**
- Consumes: `useNavCollapse().toggleSidebar` (Task 6). `inject('aiAgent').openPreview` is added to the layout's `provide` here.
- Produces:
  - **`AgentPageHeader` props:** `title: String` (required), `beta: Boolean`. Slot `actions`. Renders, in order:
    - a `Button` `icon="i-lucide-panel-left"` `variant="ghost" color="slate" size="sm"` with `aria-label` "Hide menu" / "Show menu", which calls `toggleSidebar`
    - an `h1.text-heading-1`
    - `Label` "Beta" (blue) when `beta`
    - at the end, the `actions` slot, then a `Button` "Preview" `icon="i-lucide-message-square-text" variant="outline" color="slate" size="sm"` that calls `openPreview`
  - **`IntroBanner` props:** `storageKey: String`, `title: String`, `body: String`.
    - Hidden once `localStorage['magpie-intro-' + storageKey] === 'closed'`.
    - Has a round close `Button` `icon="i-lucide-x"` `aria-label` "Close".
    - Style: `rounded-xl bg-n-blue-2 outline outline-1 outline-n-blue-6 p-5`, title `text-heading-2`.

- [ ] **Step 1: Write the failing spec `AgentPageHeader.spec.js`**
  - `shows the title and Beta`
  - `Preview calls openPreview`
  - `the menu button collapses the sidebar and remembers it`
  - `IntroBanner hides after close and stays hidden`

- [ ] **Step 2: Run and check it fails.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/AgentPageHeader.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement both components.** When `isCollapsed` is true, the layout hides the left `aside` on `lg` screens.

- [ ] **Step 4: Replace each page's own `<h1>` with `AgentPageHeader`**, and move the page's existing top-right buttons into `#actions`:
  - Procedures: "Data connectors", "New procedure"
  - Attributes: "Create attribute"
  - Tests: "See traces"
  - Traces keeps its back link above the header

  Add `IntroBanner` to two pages:
  - **Data:** title "Give Magpie context about your customers", body "Magpie reads these at the start of every chat, so answers fit the person from the first message."
  - **Guidance:** title "Shape how Magpie talks and answers", body "Write short guidelines in plain words. Magpie reads them top to bottom on every answer."

- [ ] **Step 5: Run every AI Agent spec and fix selectors that looked for the old `h1` markup.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`. Expected: PASS.

- [ ] **Step 6: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add app/javascript/dashboard
git commit -m "feat(ai-agent): shared page header with preview button and intro banners"
```

---

### Task 8: Preview panel

**Files:**
- Rename: `routes/dashboard/aiAgent/components/TryPanel.vue` → `PreviewPanel.vue`, and `specs/TryPanel.spec.js` → `specs/PreviewPanel.spec.js`
- Create: `routes/dashboard/aiAgent/components/PreviewTimeline.vue`
- Modify: `AgentLayout.vue`, `api/aiAgent.js`, `i18n/locale/en/aiAgent.json` (rename the `TRY` keys to `PREVIEW`)

**Interfaces:**
- Consumes: the preview API with `channel` (Task 3, passed through by the existing Rails `previews_controller.rb`; add `channel` to its permitted params and spec), and `aiAgentAPI.setup()` (Task 6) to know whether any content exists.
- Produces:
  - `aiAgentAPI.preview({ messages, customer, useDraft, contactId, channel })`.
  - `PreviewTimeline` props: `turn: { steps, sources, guidance, attributes, rule, handoff }`. It renders one row per item with these icons:

    | Item | Icon | Text |
    |---|---|---|
    | Attributes | `i-lucide-tags` | "Set {name} to {value}" |
    | Rule | `i-lucide-arrow-up-right` | "Rule '{name}' matched" |
    | Guidance | `i-lucide-compass` | "Followed '{title}'" |
    | Sources | `i-lucide-book-open` | "Used {n} sources", with the titles listed under it |
    | Steps | `i-lucide-check` | the step label |
    | Handoff | `i-lucide-user` | "Would hand this chat to a person" |

**Layout, top to bottom:**
1. **Header:** "Preview", `Button icon="i-lucide-rotate-ccw"` (aria "Start over"), and close `i-lucide-x` when closable.
2. **Channel switch:** a segmented control "Chat" (`i-lucide-message-circle`) / "Email" (`i-lucide-mail`). Selected: `bg-n-blue-3 text-n-blue-11`, the same as the Guidance basics buttons. Switching starts over.
3. **"Testing as" row:** `i-lucide-id-card` and a select:
   - "A visitor" (default)
   - "A signed-in customer": shows the email input
   - "A real contact": shows `ContactPicker`
4. **Checkbox:** "Include my unpublished changes" (kept).
5. **TabBar:** "Customer view" | "What Magpie did". The second tab shows `PreviewTimeline` for the latest Magpie turn, or "Send a message to see what Magpie does." when there is none.
6. **Empty state:**
   - When setup says `content: false`: centred `i-lucide-bot` on a `size-12 rounded-full bg-n-alpha-2` circle, `text-heading-2` "Start a preview chat", body "Magpie answers from your content. Add some, then try it here.", and `Button` "Add content" going to `ai_agent_content`.
   - Otherwise: "Ask a question your customers might ask." and, in small slate text, "Nothing you try here reaches a customer."
7. **Composer:** placeholder "Ask like a customer would", send `i-lucide-send-horizontal`.

- [ ] **Step 1: Update and extend the spec in `PreviewPanel.spec.js`:**
  - `sends channel email after switching to Email and starts over`
  - `a visitor sends verified false and no contact`
  - `a signed-in customer sends the email as verified`
  - `a real contact sends contact_id`
  - `What Magpie did lists attributes, rule, guidance and sources of the latest answer`
  - `shows Add content when there is no content`

- [ ] **Step 2: Run and check it fails.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/PreviewPanel.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** In the layout, rename the try state to preview: `isPreviewDocked`, localStorage key `magpie-preview-open`, with a one-time read of the old `magpie-try-open`. Provide `openPreview` (the old `openTry`). Remove the old "Try Magpie" sidebar button, since the page header has Preview now. Also update `previews_controller.rb` and its spec to permit `channel` (`chat` or `email`, anything else answers 422).

- [ ] **Step 4: Run and check it passes.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent && bundle exec rspec spec/requests/api/v1/accounts/ai_agent_tab_spec.rb`. Expected: PASS.

- [ ] **Step 5: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add app
git commit -m "feat(ai-agent): Preview panel with chat or email, testing as, and what Magpie did"
```

---

### Task 9: Get started page

**Files:**
- Create: `routes/dashboard/aiAgent/pages/GetStarted.vue`, `routes/dashboard/aiAgent/specs/GetStarted.spec.js`
- Modify: `aiAgent.routes.js`, `i18n/locale/en/aiAgent.json`

**Interfaces:**
- Consumes: `aiAgentAPI.setup()` (Task 6), `inject('aiAgent').openPreview` (Task 7), `groupsFor` (Task 6).

**Page content:**
- `AgentPageHeader` titled "Get started".
- H2 (`text-heading-1`) "Magpie answers your customers for you." with the body "Teach it from your content, check it in Preview, then turn it on for a channel."
- A `ul` of 5 rows. Each row has:
  - an icon: `i-lucide-circle-check` `text-n-teal-9` when done, `i-lucide-circle` `text-n-slate-8` when not
  - a title and one line of help
  - a `Button` ("Do it" when not done, `variant="ghost"` "Open" when done)
- Rows:

  | Step | Title | Help | Button goes to |
  |---|---|---|---|
  | `channel_on` | Turn Magpie on for a channel | Start with Draft: a person checks each reply before it goes out. | `ai_agent_deploy` with the first group |
  | `content` | Add content | Websites, files and snippets Magpie answers from. | `ai_agent_content` |
  | `tone` | Set name and tone | Pick a name, a tone and how long answers should be. Publish to finish. | `ai_agent_guidance` |
  | `preview` | Try Magpie in Preview | Ask a few questions your customers ask. | calls `openPreview` |
  | `widget` | Install the chat widget | Add one line of code to your site so customers can chat. | `ai_agent_deploy` with `chat` |

- When all 5 are done, the list sits under a teal `Label` "All set" and a link "See how Magpie is doing" to `ai_agent_overview`.

- [ ] **Step 1: Write the failing spec**
  - `shows five steps with done ones checked`
  - `the first undone step's button is solid and the rest are faded` (`variant="solid"` for the first undone, `variant="faded"` for the rest)
  - `Try Magpie calls openPreview`
  - `all done shows All set and the overview link`

- [ ] **Step 2: Run and check it fails.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/GetStarted.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement and point the `''` route at it.**

- [ ] **Step 4: Run and check it passes.** Same command. Expected: PASS.

- [ ] **Step 5: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add app/javascript/dashboard
git commit -m "feat(ai-agent): Get started page with the five setup steps"
```

---

### Task 10: Deploy pages

**Files:**
- Create:
  - `routes/dashboard/aiAgent/pages/Deploy.vue`
  - `routes/dashboard/aiAgent/components/DeployStage.vue`
  - `routes/dashboard/aiAgent/specs/Deploy.spec.js`
- Delete: `routes/dashboard/aiAgent/pages/Channels.vue`. Move its tests into `Deploy.spec.js` and delete `specs/Channels.spec.js`.
- Modify: `aiAgent.routes.js`, `i18n/locale/en/aiAgent.json`

**Interfaces:**
- Consumes:
  - `aiAgentAPI.deploySummary()` (Task 6)
  - `groupsFor`, `GROUP_ICONS` (Task 6)
  - the existing `ChannelModeRow.vue`, `WidgetInstall.vue` and `aiAgentAPI.updateInbox`
- Produces:
  - `DeployStage` props: `icon: String`, `tone: 'amber' | 'slate' | 'teal'`, `title: String`, `rows: Array<{ label, value, to?, warning? }>`.
  - Each row is a `router-link` (when `to`) or a `button`, with the label, a slate value and `i-lucide-chevron-right`.
  - `warning` shows an amber `Label` with `i-lucide-circle-alert`.

**Page `/ai-agent/deploy/:channel`:**
- Redirects to `ai_agent_get_started` when the account has no inboxes in that group.
- **Header:** `AgentPageHeader` titled by the group ("Chat", "Email", "WhatsApp", "Social", "SMS"), with a status `Label` in `#actions`: teal "Live", amber "Draft only" or slate "Off".
- **Three `DeployStage` cards** with a `w-px h-6 bg-n-weak ms-6` line between them:
  1. `i-lucide-hand`, amber, **"When a customer writes"**. Rows:
     - "Who Magpie answers": the audience of the group's inboxes ("Everyone", "Signed-in customers", "Visitors", or "Depends on the inbox" when they differ)
     - "Inboxes": names joined by ", "
     - "Mode": "Auto", "Draft", "Off" or "Mixed"

     The Inboxes and Mode rows open a `SidePanel` titled "Inboxes" with one `ChannelModeRow` per inbox. This is the old Channels page content for that group.
  2. `i-lucide-bot`, slate, **"Magpie answers"**. Rows:
     - "Using content": "{websites} websites, {files} files, {snippets} snippets, {articles} help articles", leaving out zero parts. With no content it shows the warning "Add content first". Goes to `ai_agent_content`.
     - "Following guidance": "{n} guidelines". Goes to `ai_agent_guidance`.
     - "Procedures": "{n} on". Goes to `ai_agent_procedures`.
  3. `i-lucide-user`, teal, **"When Magpie can't solve it"**. Row: "Hands off": "{rules} rules, then Magpie picks the team". Goes to `ai_agent_escalation`.
- **`chat` group only:** `WidgetInstall` under the flow for each website inbox, as the Channels page did.

- [ ] **Step 1: Write the failing spec**
  - `shows the three stages with counts`
  - `leaves out zero content parts and warns when there is none`
  - `Mode row opens the inbox list and changing a mode calls updateInbox`
  - `unknown channel redirects to Get started`
  - `shows the widget code only on chat`
  - `status label is Draft only when inboxes are draft`

- [ ] **Step 2: Run and check it fails.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Deploy.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement, delete `Channels.vue` and its spec, and point the routes.**

- [ ] **Step 4: Run and check it passes.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`. Expected: PASS.

- [ ] **Step 5: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add -A app/javascript/dashboard
git commit -m "feat(ai-agent): Deploy pages per channel type with the three-stage flow"
```

---

### Task 11: Version history and the publish note

**Files:**
- Create:
  - `routes/dashboard/aiAgent/pages/Versions.vue`
  - `routes/dashboard/aiAgent/components/PublishDialog.vue`
  - `routes/dashboard/aiAgent/specs/Versions.spec.js`
  - `routes/dashboard/aiAgent/specs/PublishDialog.spec.js`
- Delete: `routes/dashboard/aiAgent/pages/Placeholder.vue`
- Modify: `AgentLayout.vue`, `components/PublishBar.vue`, `specs/PublishBar.spec.js`, `aiAgent.routes.js`, `i18n/locale/en/aiAgent.json`

**Interfaces:**
- Consumes: `aiAgentAPI.releases()`, `rollbackRelease(number)`, `publishTrain(note)` (Task 6).
- Produces:
  - **`PublishDialog`:**
    - A `Dialog` titled "Publish changes".
    - Description: "Customers get the new version right away."
    - A `TextArea` labelled "What changed? (optional)" with `maxLength` 300 and a "{n} / 300" count.
    - Confirm button "Publish". It emits `publish(note)`.
  - **PublishBar:** "Publish" now opens `PublishDialog`. "Publish anyway" (failing tests) opens it too.

**Versions page:**
- `AgentPageHeader` titled "Versions".
- One row per release, newest first:
  - `i-lucide-git-commit-horizontal`
  - "Version {n}"
  - `Label` teal "Live" on the live one, slate "Previously live" on the others
  - "Published by {by} · {relative time}"
  - the note, if any
  - a `Label` chip for each changed section, named as the nav names them (basics → "Guidance", customer_data → "Data")
  - a `Button` "Roll back" (`variant="ghost"`) on rows that are not live
- "Roll back" opens an alert `Dialog`: "Go back to version {n}?" with the body "Customers get version {n} right away. Your unpublished changes are replaced." and confirm "Roll back".
- After it, bump `published` (the existing provide) so every Train page reloads.
- Empty state: "Nothing published yet. Your first publish shows up here."

- [ ] **Step 1: Write the failing specs**
  - `PublishDialog emits the note and counts characters`
  - `PublishBar opens the dialog and publishes with the note`
  - `Versions lists releases newest first with Live on the first`
  - `Roll back asks first, then calls rollbackRelease and reloads`
  - `Versions shows the empty text`

- [ ] **Step 2: Run and check they fail.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Versions.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/PublishDialog.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/PublishBar.spec.js`. Expected: FAIL.

- [ ] **Step 3: Implement. The layout's `publish(note)` calls `publishTrain(note)`. Delete `Placeholder.vue`.**

- [ ] **Step 4: Run and check they pass.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`. Expected: PASS.

- [ ] **Step 5: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add -A app/javascript/dashboard
git commit -m "feat(ai-agent): version history with roll back and a note on publish"
```

---

### Task 12: Used, Solved and Handed off columns

**Files:**
- Create: `routes/dashboard/aiAgent/components/ItemStats.vue`, `routes/dashboard/aiAgent/specs/ItemStats.spec.js`
- Modify: `components/GuidanceCategory.vue`, `pages/Escalation.vue`, `pages/Procedures.vue`, their specs, `i18n/locale/en/aiAgent.json`

**Interfaces:**
- Consumes: `aiAgentAPI.itemStats(kind)` (Task 6). Each page loads it once on mount for its kind: `guidance` (Guidance page), `rule` (Escalation), `procedure` (Procedures).
- Produces:
  - `ItemStats` props: `stat: { used: number, solved: number | null, handed_off: number | null } | undefined`, `layout: 'cells' | 'line'`.
    - `cells` renders three `td`s for table rows.
    - `line` renders `font-mono text-label-small text-n-slate-11`: "Used {used} · Solved {solved}% · Handed off {handed_off}%".
    - A missing stat or a `null` percentage shows "--" with no "%".

**Where it goes:**
- **Guidance rows (`GuidanceCategory.vue`):** add a right side with `line`. Fin's table columns arrive with the Phase 4 guidance rebuild.
- **Escalation rule rows:** `line` under the sentence.
- **Procedures list rows:** `line` under the "when" text, replacing nothing.

- [ ] **Step 1: Write the failing spec**
  - `shows -- for an item with no uses`
  - `shows whole percentages`
  - `cells layout renders three cells`
  - In each page spec: `loads stats for its kind once and shows them on the matching row`.

- [ ] **Step 2: Run and check it fails.** Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent`. Expected: FAIL.

- [ ] **Step 3: Implement. A failed stats call leaves every row at "--" and shows no alert.**

- [ ] **Step 4: Run and check it passes.** Same command. Expected: PASS.

- [ ] **Step 5: Lint and commit**

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
git add app/javascript/dashboard
git commit -m "feat(ai-agent): used, solved and handed-off stats on guidance, rules and procedures"
```

---

### Task 13: Full check

- [ ] **Step 1: Run every suite**
  - `cd agent && npm test`
  - `cd brain && pytest -q`
  - `bundle exec rspec spec/requests/api/v1/accounts/ai_agent*_spec.rb`
  - `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/specs/aiAgent.spec.js`

  Expected: all PASS.
- [ ] **Step 2: Lint**
  - `pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/aiAgent.js`
  - `bundle exec rubocop app/controllers/api/v1/accounts/ai_agents app/services/magpie config/routes.rb`

  Expected: no offenses.
- [ ] **Step 3: Look at it.** Run `pnpm dev`, open `/app/accounts/1/ai-agent`, and take screenshots at 1440 px of:
  - Get started
  - Content (header)
  - a Deploy page
  - Versions
  - the Preview panel with "What Magpie did" open

  Check them against spec sections 1, 2, 10 and 12.
- [ ] **Step 4: Commit any fixes** with `fix(ai-agent): …` messages.
