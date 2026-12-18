# Content Imports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a team import Shopify products and Zendesk, Intercom, Notion and Confluence articles into Magpie's knowledge from AI Agent > Train > Content, updated daily.

**Architecture:** Each import is a new kind of row in `agent.knowledge_sources`, read by the existing `read_source` queue and refreshed by the existing daily schedule. A small reader module per provider (`agent/src/imports/`) turns the provider's products or pages into `ReadPage`s; the reader service converts their HTML to Markdown. Sign-ins reuse the OAuth flow in `agent/src/apps.ts`, with a flag that keeps import-only apps out of Magpie's live lookups. Rails stays a thin admin-only proxy, and the Content page gains an Import card group, one dialog and a page/space picker.

**Tech Stack:** Agent: TypeScript, Hono, pg, zod, pg-boss, Vitest on real Postgres. Reader: Python, FastAPI, Docling, pytest. App: Rails 7 (RSpec, RuboCop), Vue 3 `<script setup>`, Tailwind, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-content-imports-design.md`. The Train plan this extends is `docs/superpowers/plans/2026-12-15-ai-agent-train.md` (Part C: Content).

## Global Constraints

- No `enterprise/` code; never copy from Chatwoot's paid code.
- New user-facing copy says MagpieReply or Magpie. Keep `X-Chatwoot-*`, `$chatwoot` and `ChatwootApp` names as they are.
- Brand color only through Tailwind tokens (`n-brand`, `n-blue-*`); no new hex values. Dashboard font Geist.
- Vue: `<script setup>` first, PascalCase components, `defineProps` with types, Tailwind only (no scoped CSS, no inline styles), logical utilities (`ms`, `me`, `start`, `end`), `reset-base list-none` on every `ul`.
- User-facing strings through i18n: `app/javascript/dashboard/i18n/locale/en/aiAgent.json` and `config/locales/en.yml`. English files only.
- No new npm packages or gems. The reader may use only libraries already in `brain/requirements-reader.txt`.
- Source kinds: `shopify`, `zendesk`, `intercom`, `notion`, `confluence`. One import per kind per team.
- Limits: `IMPORT_MAX_DOCUMENTS = 500` per import; pages under 80 characters of text are skipped (`MIN_PAGE_CHARS`).
- Past the limit, keep the 500 most recently updated and record the full count; the row reads "500 of 812 read".
- Daily refresh: the same rule as websites, read again after 20 hours, for teams whose agent mode is not `off`.
- A lost sign-in marks the row failed with "Sign in to {Name} again." Pages from the last good read stay in use.
- Imported text goes only to Magpie's knowledge. Nothing is written back to any provider.
- Import-only apps (Notion, Intercom, Atlassian) never reach Magpie's live lookups and never show on the Data page's app list.
- Shopify signs in per store (the team types `name.myshopify.com`) with Shopify's own OAuth, scopes `read_products,read_orders`, and is read through the Admin GraphQL API at `SHOPIFY_API_VERSION = '2026-10'` (check). Added 2026-12-18 after Task 1 found `mcp.shopify.com` can't read a store (Vincent chose to build the real sign-in).

## Review Focus

1. **A provider returns an empty list on a good day (a store with no active products, a help center with no published articles).** Expect the row to fail with "Nothing to import was found." and keep the last good pages, like a website with no text. Test in Task 6.
2. **A provider rate-limits mid-import (HTTP 429).** Expect the job to throw so pg-boss retries it; the row stays `reading` until the final try, then "Couldn't read this right now. Try again later." Test in Task 6.
3. **The team disconnects Shopify on the Data page while a Shopify import exists.** Expect the next read to fail with "Sign in to Shopify again." and a reconnect button, with documents kept. Test in Task 6.
4. **Notion or Confluence picks that point at pages the token can no longer see.** Expect the read to skip them and keep going; if every pick is gone, fail with "Nothing to import was found." Test in Task 7.
5. **A Zendesk address typed as `https://help.example.com/hc/en-us` or with trailing slashes.** Expect it to be normalized to `https://help.example.com` before saving and before the duplicate check. Test in Task 4.

---

## File map

| File | Change |
|---|---|
| `docs/superpowers/specs/2026-12-18-content-imports-providers.md` | Create (Task 1): what each provider's sign-in and read calls are |
| `agent/src/db/migrations/013_imports.sql` | Create: new kinds, `settings`, `found` |
| `agent/src/sources.ts` | Import kinds, `addImport`, `setImportSettings`, `sourcesDueForRead`, `saveRead` with `found` |
| `agent/src/apps.ts` | `notion`, `intercom`, `atlassian` providers; `usedFor`; `accessFor` |
| `agent/src/shopify-auth.ts`, `agent/src/db/migrations/014_connection_site.sql` | Shopify store sign-in (Task 3b) |
| `brain/magpie_brain/shopify.py`, `brain/magpie_brain/apps.py`, `brain/magpie_brain/engine.py` | Shopify order lookups (Task 6b) |
| `agent/src/mcp.ts` | `callTool` |
| `brain/magpie_reader/main.py`, `brain/magpie_reader/html.py` | `POST /html` |
| `agent/src/reader.ts` | `htmlToMarkdown` |
| `agent/src/imports/types.ts` | `ImportReader`, `ImportContext`, `ImportResult`, `ImportError` |
| `agent/src/imports/{zendesk,shopify,intercom,notion,confluence}.ts` | One reader each |
| `agent/src/imports/index.ts` | `IMPORT_READERS`, `limitDocuments` |
| `agent/src/jobs/read-source.ts` | Reads imports |
| `agent/src/jobs/sync-knowledge.ts` | Document ids for import kinds |
| `agent/src/worker.ts` | Refresh uses `sourcesDueForRead`; read deps gain apps |
| `agent/src/internal.ts` | Create import, choices, settings routes; `sourceJson` fields |
| `agent/src/http.ts` | Callback skips the tool count for import-only apps |
| `app/services/magpie/agent_client.rb` | `add_import`, `import_choices`, `set_import_settings` |
| `app/controllers/api/v1/accounts/ai_agents/sources_controller.rb`, `imports_controller.rb`, `config/routes.rb` | Proxy |
| `app/javascript/dashboard/api/aiAgent.js` | Client calls |
| `app/javascript/dashboard/routes/dashboard/aiAgent/pages/Content.vue` | Import cards, callback handling |
| `app/javascript/dashboard/routes/dashboard/aiAgent/components/ImportDialog.vue` | Create: Zendesk address, sign-in, picker |
| `app/javascript/dashboard/routes/dashboard/aiAgent/components/SourcesTable.vue` | Count line, reconnect, edit picks |
| `docs/magpiereply.md`, `deployment/` env examples | Env vars and running cost |

## Test commands

- Agent: `cd agent && npx vitest run test/<file>.test.ts` (needs the test Postgres from `test/global-setup.ts`); `npm run typecheck`.
- Reader: `cd brain && pytest tests/test_reader_html.py -q`.
- Rails: `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_imports_spec.rb`; `bundle exec rubocop <files>`.
- Vue: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/<file>.spec.js`; `pnpm exec eslint <files>`.

---

### Task 1: Check each provider and write down the calls

No code. Every later provider task builds on what this task records. Use only each vendor's own docs.

**Files:**
- Create: `docs/superpowers/specs/2026-12-18-content-imports-providers.md`

- [ ] **Step 1: For each of Shopify, Zendesk, Intercom, Notion and Atlassian (Confluence), record:**
  - Sign-in: does its MCP server's auth server allow self-registration (a `registration_endpoint` in `/.well-known/oauth-authorization-server`)? If not, the developer app and the env var names (`<NAME>_CLIENT_ID`, `<NAME>_CLIENT_SECRET`). Zendesk: confirm public help centers answer `GET /api/v2/help_center/articles.json` with no sign-in.
  - Read path: the MCP tools (name, arguments, shape of the answer) that list and fetch products, articles, pages or spaces, or, if the MCP server has none, the REST endpoints and whether the MCP token works on them.
  - Paging and the rate limit.
  - Any site id the read needs (Shopify shop domain, Atlassian cloud id) and where it comes from.
  - Body format (HTML, Markdown, Notion blocks, Confluence storage format).
- [ ] **Step 2: Mark anything not confirmed on the vendor's page as "check". If a provider can't be read with the token from the existing flow, write that down and stop: tell Vincent before Task 7 or 8.**
- [ ] **Step 3: Commit**

```bash
git add -- docs/superpowers/specs/2026-12-18-content-imports-providers.md
git commit -m "docs: provider calls for content imports" -- docs/superpowers/specs/2026-12-18-content-imports-providers.md
```

---

### Task 2: Import kinds in the database and `sources.ts`

**Files:**
- Create: `agent/src/db/migrations/013_imports.sql`
- Modify: `agent/src/sources.ts`
- Test: `agent/test/imports-sources.test.ts`

**Interfaces:**
- Produces:
  - `type ImportKind = 'shopify' | 'zendesk' | 'intercom' | 'notion' | 'confluence'`; `IMPORT_KINDS: readonly ImportKind[]`; `isImportKind(value: string): value is ImportKind`
  - `KnowledgeSource.kind: 'website' | 'file' | 'snippet' | ImportKind`; new fields `settings: ImportSettings` and `found: number | null`
  - `type ImportSettings = { pageIds?: string[]; spaceKeys?: string[] }`
  - `addImport(db, teamId, kind: ImportKind, fields: { url?: string; settings?: ImportSettings }): Promise<KnowledgeSource | null>` (null when the team already has this kind)
  - `setImportSettings(db, teamId, sourceId, settings: ImportSettings): Promise<KnowledgeSource | null>`
  - `saveRead(db, sourceId, pages, found?: number)`: stores `found` (defaults to `pages.length`)
  - `sourcesDueForRead(db): Promise<Array<{ id: number; teamId: number }>>` replaces `websitesDueForRead` and covers websites plus every import kind

- [ ] **Step 1: Write the failing tests**

```ts
test('adds one import per kind per team', async () => {
  expect(await addImport(db, team.id, 'notion', { settings: { pageIds: ['p1'] } })).toMatchObject({ kind: 'notion', settings: { pageIds: ['p1'] }, status: 'reading' });
  expect(await addImport(db, team.id, 'notion', {})).toBeNull();
});
test('a Zendesk import needs its address', async () => {
  await expect(addImport(db, team.id, 'zendesk', {})).rejects.toThrow();
});
test('saveRead keeps the full count', async () => {
  const source = (await addImport(db, team.id, 'shopify', {}))!;
  await saveRead(db, source.id, [{ url: null, title: 'Mug', body: 'x'.repeat(100) }], 812);
  expect(await findSource(db, source.id)).toMatchObject({ pages: 1, found: 812, status: 'ready' });
});
test('imports and websites are due after 20 hours, files and snippets never', async () => {
  // a website, a file, a snippet and a Shopify import read 21 hours ago; a Notion import read 1 hour ago
  expect((await sourcesDueForRead(db)).map(due => due.id).sort()).toEqual([websiteId, shopifyId].sort());
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd agent && npx vitest run test/imports-sources.test.ts`
Expected: FAIL, `addImport` is not exported.

- [ ] **Step 3: Write `013_imports.sql`**

Replace both checks from `009_content.sql`: kind in the eight kinds; `zendesk` needs `url`; the other imports need nothing. Add `settings jsonb not null default '{}'` and `found integer`. Add `create unique index knowledge_sources_one_import on agent.knowledge_sources (team_id, kind) where kind in ('shopify','zendesk','intercom','notion','confluence')`.

- [ ] **Step 4: Implement the interfaces above in `sources.ts`**

Add `settings, found` to `SOURCE_COLUMNS`, `SourceRow` and `toSource`. `addImport` uses `on conflict do nothing` against the new index. Rename `websitesDueForRead` to `sourcesDueForRead` and update its one caller in `worker.ts`.

- [ ] **Step 5: Run the new tests and the existing source tests**

Run: `cd agent && npx vitest run test/imports-sources.test.ts test/read-source.test.ts test/content.test.ts && npm run typecheck`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add agent/src/db/migrations/013_imports.sql agent/src/sources.ts agent/src/worker.ts agent/test/imports-sources.test.ts
git commit -m "feat(agent): import kinds for knowledge sources"
```

---

### Task 3: Import-only apps, `accessFor` and `callTool`

**Files:**
- Modify: `agent/src/apps.ts`, `agent/src/mcp.ts`, `agent/src/http.ts`
- Test: `agent/test/apps.test.ts`, `agent/test/mcp.test.ts` (create)

**Interfaces:**
- Consumes: Task 1's sign-in findings (MCP URL, scope, `clientFromEnv` for each new provider).
- Produces:
  - `Provider` gains `'notion' | 'intercom' | 'atlassian'`
  - `ProviderInfo.usedFor: Array<'lookups' | 'imports'>`. Stripe, Linear, HubSpot: `['lookups']`. Shopify: `['lookups', 'imports']`. Notion, Intercom, Atlassian: `['imports']`.
  - `IMPORT_PROVIDER: Record<Exclude<ImportKind, 'zendesk'>, Provider>` = `{ shopify: 'shopify', intercom: 'intercom', notion: 'notion', confluence: 'atlassian' }`
  - `accessFor(deps: AppsDeps, teamId: number, provider: Provider): Promise<{ token: string; site: string | null } | null>`: a fresh access token, refreshing like `connectionsForTurn`, plus the connection's `site` (Shopify's shop domain after Task 3b; null otherwise); null (and the connection marked failed) when not connected or the refresh is refused; throws when the provider is down.
  - Migration `014_connection_site.sql`: `alter table agent.connections add column site text`.
  - Atlassian: `scope` = `'read:me offline_access read:confluence:agent-interface search:confluence:agent-interface'`; MCP URL `https://mcp.atlassian.com/v2/mcp`. Notion `https://mcp.notion.com/mcp`, Intercom `https://mcp.intercom.com/mcp` (see the providers doc).
  - `callTool(url: string, token: string, name: string, args: Record<string, unknown>, fetchFn?: typeof fetch): Promise<unknown>`: initialize, then `tools/call`; returns `result.structuredContent ?? result.content`; throws `McpError` on an error answer or `result.isError`.

- [ ] **Step 1: Write the failing tests**

```ts
test('import-only apps stay out of turns and the Data page', async () => {
  await connectFake(db, team.id, 'notion');
  await connectFake(db, team.id, 'stripe');
  expect((await connectionsForTurn(deps, team.id)).map(c => c.provider)).toEqual(['stripe']);
  expect((await listConnections(deps, team.id)).map(c => c.provider)).not.toContain('notion');
});
test('accessFor refreshes an expiring key and returns null when the refresh is refused', async () => { /* expires_at in 1 minute; fake token endpoint 200, then 400 */ });
test('callTool returns structured content and throws on isError', async () => { /* fake fetch answering initialize, initialized, tools/call */ });
```

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/apps.test.ts test/mcp.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement.** Move the refresh block of `connectionsForTurn` into `accessFor` and call it from there. Filter `connectionsForTurn` and `listConnections` on `usedFor.includes('lookups')`. Factor the initialize handshake in `mcp.ts` into one helper used by `listTools` and `callTool`. In `http.ts`, the callback's test step still lists tools (it proves the token works) for every provider.

- [ ] **Step 4: Run all app and turn tests**

Run: `cd agent && npx vitest run test/apps.test.ts test/mcp.test.ts test/turn.test.ts test/preview.test.ts && npm run typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent/src/apps.ts agent/src/mcp.ts agent/src/http.ts agent/src/db/migrations/014_connection_site.sql agent/test/apps.test.ts agent/test/mcp.test.ts
git commit -m "feat(agent): import-only app sign-ins and MCP tool calls"
```

---

### Task 3b: Shopify store sign-in

Today's Shopify entry points at `mcp.shopify.com`, which can't read a store (providers doc, "Read this first"). This task replaces it with Shopify's per-store OAuth. Read the Shopify section of `docs/superpowers/specs/2026-12-18-content-imports-providers.md`.

**Files:**
- Create: `agent/src/shopify-auth.ts`
- Modify: `agent/src/apps.ts`, `agent/src/http.ts`, `agent/src/internal.ts`, `app/services/magpie/agent_client.rb`, `app/controllers/api/v1/accounts/ai_agents/apps_controller.rb`, `app/javascript/dashboard/routes/dashboard/aiAgent/components/AppConnections.vue`, `app/javascript/dashboard/api/aiAgent.js`, `app/javascript/dashboard/i18n/locale/en/aiAgent.json`
- Test: `agent/test/shopify-auth.test.ts`, `spec/requests/api/v1/accounts/ai_agent_apps_spec.rb`, `app/javascript/dashboard/routes/dashboard/aiAgent/specs/AppConnections.spec.js`

**Interfaces:**
- Consumes: `accessFor`, `agent.connections.site` (Task 3).
- Produces:
  - `SHOPIFY_API_VERSION = '2026-10'`; `shopifyAdminUrl(shop: string): string` = `https://{shop}/admin/api/2026-10/graphql.json`
  - `normalizeShop(input: string): string | null`: accepts `name`, `name.myshopify.com`, `https://name.myshopify.com/...`; returns `name.myshopify.com` or null
  - `startShopifyConnect(deps, teamId, shop): Promise<string>`: authorize URL `https://{shop}/admin/oauth/authorize` with `client_id`, `scope=read_products,read_orders`, `redirect_uri` = `callbackUrl(deps)`, `state`; saves the pending row with `site = shop`
  - `finishShopifyConnect(deps, query)`: verifies `hmac` (HMAC-SHA256 of the sorted query without `hmac`, keyed by `SHOPIFY_CLIENT_SECRET`, timing-safe compare), checks `shop` matches the saved `site`, exchanges the code at `https://{shop}/admin/oauth/access_token` with `expiring=1`, stores both tokens and `expires_at`, then tests with `{ shop { name } }`
  - `accessFor` refreshes Shopify at the same token URL with `grant_type=refresh_token` and stores the new pair; 401 means "Sign in to Shopify again."
  - `connectionsForTurn` gives Shopify `url: shopifyAdminUrl(site)`
  - `POST /internal/accounts/:accountId/apps/shopify/connect` takes `{ shop }`; 422 "Enter your store address, like name.myshopify.com" for a bad one
  - The callback in `http.ts` sends Shopify (it has `hmac` and `shop`) to `finishShopifyConnect`, others to `finishConnect`
  - Data page: Connect on Shopify first asks for the store address

- [ ] **Step 1: Write the failing tests**

```ts
test('normalizes store addresses', () => {
  expect(normalizeShop('Acme')).toBe('acme.myshopify.com');
  expect(normalizeShop('https://acme.myshopify.com/admin')).toBe('acme.myshopify.com');
  expect(normalizeShop('shop.acme.com')).toBeNull();
});
test('the authorize link asks for products and orders', async () => { /* scope=read_products,read_orders, redirect_uri, state; row has site */ });
test('a callback with a wrong hmac is refused', async () => { /* ok false, no tokens saved */ });
test('a good callback saves both tokens and the store', async () => { /* expiring=1 sent; access, refresh, expires_at saved */ });
test('accessFor refreshes Shopify and saves the new pair', async () => { ... });
test('a turn gets the store Admin API address', async () => { expect(c.url).toBe('https://acme.myshopify.com/admin/api/2026-10/graphql.json'); });
```

Rails: connect passes `shop` through. Vue: Connect on Shopify shows the store field and sends `shop`.

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/shopify-auth.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement.** Remove Shopify's `mcpUrl` use; keep `clientFromEnv` `SHOPIFY_CLIENT_ID`/`SHOPIFY_CLIENT_SECRET`. Shopify keeps `usedFor: ['lookups', 'imports']`.

- [ ] **Step 4: Run agent suite, Rails spec, Vue spec, linters**

Run: `cd agent && npx vitest run && npm run typecheck`, `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_apps_spec.rb`, `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/AppConnections.spec.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(agent): Shopify store sign-in with the Admin API"
```

---

### Task 4: HTML to Markdown in the reader, and the Zendesk reader

**Files:**
- Create: `brain/magpie_reader/html.py`, `brain/tests/test_reader_html.py`
- Modify: `brain/magpie_reader/main.py`, `agent/src/reader.ts`
- Create: `agent/src/imports/types.ts`, `agent/src/imports/zendesk.ts`, `agent/src/imports/index.ts`
- Test: `agent/test/imports-zendesk.test.ts`

**Interfaces:**
- Produces:
  - Reader `POST /html` with `{ "documents": [{ "id": str, "html": str }] }` (at most 100 per call, each at most 2 MB) answers `{ "documents": [{ "id": str, "markdown": str }] }`, using Docling's HTML backend already in use for HTML files.
  - `ReaderClient.htmlToMarkdown(documents: Array<{ id: string; html: string }>): Promise<Map<string, string>>`; batches of 100.
  - In `imports/types.ts`:
    ```ts
    export interface ImportContext {
      source: KnowledgeSource;
      token: string | null;           // null for Zendesk
      site: string | null;            // Shopify's shop domain; null otherwise
      reader: ReaderClient;
      fetch: typeof fetch;
    }
    export interface ImportedPage { id: string; url: string | null; title: string; body: string; updatedAt: string }
    export type ImportReader = (context: ImportContext) => Promise<ImportedPage[]>;
    export class ImportError extends Error {}   // a problem the team can fix; message shown on the row
    ```
  - `imports/index.ts`: `IMPORT_READERS: Record<ImportKind, ImportReader>`; `limitDocuments(pages: ImportedPage[]): { pages: ImportedPage[]; found: number }` keeps the newest `IMPORT_MAX_DOCUMENTS = 500` by `updatedAt`.
  - `normalizeZendeskUrl(input: string): string | null` (origin only, https only, null when not a valid address).

- [ ] **Step 1: Write the failing tests**

```python
def test_html_becomes_markdown(client):
    answer = client.post("/html", json={"documents": [{"id": "1", "html": "<h2>Returns</h2><p>Within <b>30 days</b>.</p>"}]}, headers=AUTH)
    assert answer.json()["documents"][0]["markdown"].startswith("## Returns")
def test_html_needs_the_key(client): ...
```

```ts
test('normalizes Zendesk addresses', () => {
  expect(normalizeZendeskUrl('https://help.example.com/hc/en-us//')).toBe('https://help.example.com');
  expect(normalizeZendeskUrl('acme.zendesk.com')).toBe('https://acme.zendesk.com');
  expect(normalizeZendeskUrl('http://acme.zendesk.com')).toBeNull();
});
test('reads every page of published articles as Markdown', async () => { /* two pages via next_page; draft articles skipped; url is html_url */ });
test('a 404 or a sign-in page means the help center is not public', async () => {
  await expect(zendesk(ctx)).rejects.toThrow(new ImportError('This help center is private or the address is wrong.'));
});
test('limitDocuments keeps the newest 500', () => { /* 812 pages in, 500 out, found 812 */ });
```

- [ ] **Step 2: Run and see them fail**

Run: `cd brain && pytest tests/test_reader_html.py -q` and `cd agent && npx vitest run test/imports-zendesk.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement the reader endpoint, `htmlToMarkdown`, the types, `limitDocuments`, `normalizeZendeskUrl` and the Zendesk reader.** Zendesk reads `GET {url}/api/v2/help_center/articles.json?per_page=100&sort_by=updated_at&sort_order=desc`, follows `next_page`, keeps articles where `draft` is false, and stops after 10 pages (1,000 articles). 429 and 5xx throw a plain `Error` so the queue retries.

- [ ] **Step 4: Run the tests**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add brain/magpie_reader brain/tests/test_reader_html.py agent/src/reader.ts agent/src/imports agent/test/imports-zendesk.test.ts
git commit -m "feat(agent): Zendesk import and HTML to Markdown in the reader"
```

---

### Task 5: Shopify and Intercom readers

**Files:**
- Create: `agent/src/imports/shopify.ts`, `agent/src/imports/intercom.ts`
- Modify: `agent/src/imports/index.ts`
- Test: `agent/test/imports-shopify.test.ts`, `agent/test/imports-intercom.test.ts`

**Interfaces:**
- Consumes: `ImportContext`, `ImportedPage`, `ImportError`, `callTool`, `shopifyAdminUrl` (Task 3b), Task 1's read paths. Shopify reads the Admin GraphQL `products(first: 250, after, query: "status:active", sortKey: UPDATED_AT, reverse: true)` at `shopifyAdminUrl(ctx.site)` with header `X-Shopify-Access-Token`; a `THROTTLED` error throws a plain `Error` so the queue retries.
- Produces: `shopify: ImportReader`, `intercom: ImportReader`, registered in `IMPORT_READERS`.

- [ ] **Step 1: Write the failing tests** (fake fetch answering the Task 1 calls)

```ts
test('one page per active product', async () => {
  const pages = await shopify(ctx);
  expect(pages[0]).toEqual({
    id: '8123', url: 'https://shop.example.com/products/blue-mug', title: 'Blue mug', updatedAt: '2026-12-01T10:00:00Z',
    body: '# Blue mug\n\nType: Mugs · Vendor: Acme · Tags: kitchen, gift\nPrice: $12.00 to $15.00\n\n## Variants\n- 12 oz: $12.00, in stock\n- 16 oz: $15.00, out of stock\n\nA mug that is blue.',
  });
});
test('draft and archived products are skipped', async () => { ... });
test('published Intercom articles, body as Markdown', async () => { ... });
```

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/imports-shopify.test.ts test/imports-intercom.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement both readers** with the calls Task 1 recorded. The Shopify body follows the layout in the test above exactly; product descriptions and Intercom bodies go through `reader.htmlToMarkdown`.

- [ ] **Step 4: Run the tests**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent/src/imports agent/test/imports-shopify.test.ts agent/test/imports-intercom.test.ts
git commit -m "feat(agent): Shopify products and Intercom articles imports"
```

---

### Task 6: Reading imports in the queue

**Files:**
- Modify: `agent/src/jobs/read-source.ts`, `agent/src/jobs/sync-knowledge.ts`, `agent/src/worker.ts`
- Test: `agent/test/read-source.test.ts`, `agent/test/sync-knowledge.test.ts`

**Interfaces:**
- Consumes: `IMPORT_READERS`, `limitDocuments`, `accessFor`, `IMPORT_PROVIDER`, `saveRead(…, found)`, `sourcesDueForRead`.
- Produces: `ReadDeps` gains `apps: AppsDeps` and `fetch?: typeof fetch`. `documentId` gives `${kind}-${document.id}` for import kinds.

- [ ] **Step 1: Write the failing tests**

```ts
test('an import saves its pages, the full count, and syncs the team', async () => { /* fake reader returns 812 pages; expect pages 500, found 812, syncTeam called */ });
test('nothing found keeps the last good pages', async () => {
  // a ready Shopify import with 3 documents; the reader returns []
  expect(await findSource(db, id)).toMatchObject({ status: 'failed', error: 'Nothing to import was found.', pages: 3 });
});
test('a lost sign-in asks to sign in again and keeps the pages', async () => {
  // no Shopify connection
  expect(await findSource(db, id)).toMatchObject({ status: 'failed', error: 'Sign in to Shopify again.' });
});
test('an ImportError is shown on the row and not retried', async () => { ... });
test('a 429 is retried, and the final try says to try later', async () => { ... });
test('sync sends imported pages with kind-prefixed ids and their links', async () => {
  expect(brain.putKnowledge).toHaveBeenCalledWith(String(team.id), expect.arrayContaining([expect.objectContaining({ id: `shopify-${docId}`, url: 'https://shop.example.com/products/blue-mug' })]));
});
```

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/read-source.test.ts test/sync-knowledge.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement.** In `readSource`, an import kind gets its token and site from `accessFor` (both null for Zendesk) and passes them in `ImportContext`, runs its reader, drops pages under `MIN_PAGE_CHARS`, applies `limitDocuments`, then `saveRead(…, found)`. `ImportError` behaves like a reader 4xx (shown, not retried). In `worker.ts`, pass `apps` into the read deps and use `sourcesDueForRead` in the refresh job.

- [ ] **Step 4: Run the agent suite**

Run: `cd agent && npx vitest run && npm run typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent/src/jobs agent/src/worker.ts agent/test/read-source.test.ts agent/test/sync-knowledge.test.ts
git commit -m "feat(agent): read and refresh imports in the queue"
```

---

### Task 6b: Shopify order lookups in the brain

Makes the Data page's Shopify connection useful in answers: Magpie can look up a verified customer's orders, the way Stripe charges work today (`brain/magpie_brain/stripe.py`, `stripe_for` in `apps.py`, used in `engine.py`).

**Files:**
- Create: `brain/magpie_brain/shopify.py`, `brain/tests/test_shopify.py`
- Modify: `brain/magpie_brain/apps.py`, `brain/magpie_brain/engine.py`

**Interfaces:**
- Consumes: the turn's Shopify connection, `url` = the store's Admin GraphQL address and `token` = the Admin access token (Task 3b).
- Produces:
  - `Order` dataclass: `name` (like "#1042"), `created_at`, `financial_status`, `fulfillment_status`, `total` (amount and currency), `items` (title and quantity), `tracking` (company, number, url)
  - `class ShopifyBackend(Protocol): async def orders_for(self, email: str) -> list[Order]`
  - `GatewayShopify(url, token)`: GraphQL `orders(first: 10, query: "email:<email>", sortKey: CREATED_AT, reverse: true)` with header `X-Shopify-Access-Token`; keeps only orders whose `email` matches exactly (case-insensitive)
  - `shopify_for(connections) -> ShopifyBackend | None`
  - In `engine.py`, a `shopify_orders` tool offered only when the customer's email is verified and Shopify is connected; it takes no arguments and always uses the verified email

- [ ] **Step 1: Write the failing tests**

```python
async def test_orders_for_uses_the_email_and_keeps_exact_matches(): ...
async def test_no_tool_without_a_verified_email(): ...
async def test_tool_ignores_an_email_the_model_passes(): ...
async def test_throttled_answer_is_a_tool_error_not_a_crash(): ...
```

- [ ] **Step 2: Run and see them fail**

Run: `cd brain && pytest tests/test_shopify.py -q`
Expected: FAIL

- [ ] **Step 3: Implement** following `stripe.py` and the Stripe tool in `engine.py`. The `Connection.provider` literal keeps `shopify`.

- [ ] **Step 4: Run the brain suite**

Run: `cd brain && pytest -q`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add brain/magpie_brain brain/tests/test_shopify.py
git commit -m "feat(brain): look up a verified customer's Shopify orders"
```

---

### Task 7: Notion and Confluence readers with page and space choices

**Files:**
- Create: `agent/src/imports/notion.ts`, `agent/src/imports/confluence.ts`
- Modify: `agent/src/imports/index.ts`, `agent/src/imports/types.ts`
- Test: `agent/test/imports-notion.test.ts`, `agent/test/imports-confluence.test.ts`

**Interfaces:**
- Produces:
  - `ImportChoice = { id: string; title: string; parent: string | null }`
  - `ImportChooser = (context: Omit<ImportContext, 'source'>) => Promise<ImportChoice[]>`
  - `IMPORT_CHOOSERS: Partial<Record<ImportKind, ImportChooser>>` with `notion` (top-level pages the token can see, at most 200) and `confluence` (spaces, at most 200)
  - `notion: ImportReader` reads `settings.pageIds` and their child pages; `confluence: ImportReader` reads current pages in `settings.spaceKeys`

- [ ] **Step 1: Write the failing tests**

```ts
test('Notion reads picked pages and their children', async () => { /* p1 with child p2; expect ids ['p1','p2'] */ });
test('a picked page the token can no longer see is skipped', async () => { /* p1 404, p3 ok; expect ['p3'] */ });
test('all picks gone means nothing found', async () => { expect(await notion(ctx)).toEqual([]); });
test('Confluence reads current pages in picked spaces', async () => { /* storage format through htmlToMarkdown */ });
test('choosers list pages and spaces', async () => { ... });
```

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/imports-notion.test.ts test/imports-confluence.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement** with Task 1's calls. Stop walking child pages once 1,000 pages are collected.

- [ ] **Step 4: Run the tests**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent/src/imports agent/test/imports-notion.test.ts agent/test/imports-confluence.test.ts
git commit -m "feat(agent): Notion and Confluence imports"
```

---

### Task 8: Agent routes for imports

**Files:**
- Modify: `agent/src/internal.ts`
- Test: `agent/test/internal.test.ts`

**Interfaces:**
- Produces (all under `/internal/accounts/:accountId`):
  - `POST /sources` also takes JSON `{ kind: ImportKind, url?: string, settings?: ImportSettings }`. Errors (422): "Enter your help center address, like https://help.example.com" (bad Zendesk url), "{Name} is already imported.", "Sign in to {Name} first." (no connected app for a signed-in kind), "Pick at least one page." / "Pick at least one space." (Notion, Confluence without picks). 201 `{ source }` and a queued read.
  - `GET /imports/:kind/choices` → `{ choices: ImportChoice[] }`; 409 "Sign in to {Name} first."; 404 for kinds without a chooser.
  - `PATCH /sources/:sourceId/settings` with `ImportSettings` → `{ source }` and a queued read; 422 with no picks.
  - `sourceJson` adds `found`, `settings`, `provider` (the `Provider` for signed-in kinds, else null) and, for imports, `name`: Zendesk url, else the provider name.

- [ ] **Step 1: Write the failing tests** for each route and each error string above, and one that `GET /sources` returns `found` and `provider`.

- [ ] **Step 2: Run and see them fail**

Run: `cd agent && npx vitest run test/internal.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement.** Use zod for the bodies, as the website body does. Update the `name` logic in `agent/src/train/routes.ts` line 36 to use the same helper as `sourceJson`.

- [ ] **Step 4: Run the agent suite**

Run: `cd agent && npx vitest run && npm run typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent/src/internal.ts agent/src/train/routes.ts agent/test/internal.test.ts
git commit -m "feat(agent): routes to add imports and pick pages"
```

---

### Task 9: Rails proxy

**Files:**
- Modify: `app/services/magpie/agent_client.rb`, `app/controllers/api/v1/accounts/ai_agents/sources_controller.rb`, `config/routes.rb`
- Create: `app/controllers/api/v1/accounts/ai_agents/imports_controller.rb`
- Test: `spec/requests/api/v1/accounts/ai_agent_imports_spec.rb`

**Interfaces:**
- Produces:
  - `AgentClient#add_import(account_id, kind, url: nil, settings: {})`, `#import_choices(account_id, kind)`, `#set_import_settings(account_id, source_id, settings)`
  - `POST /api/v1/accounts/:id/ai_agent/sources` with `kind` (and `url` or `settings`) calls `add_import`; without `kind` it behaves as now.
  - `GET /api/v1/accounts/:id/ai_agent/imports/:kind/choices`
  - `PATCH /api/v1/accounts/:id/ai_agent/sources/:id/settings`
  - Administrators only, through `BaseController`. Agent 422 and 409 messages pass through.

- [ ] **Step 1: Write the failing request specs** in the style of `ai_agent_sources_spec.rb`: creates a Zendesk import, lists Notion choices, saves picks, passes a 409 message through, refuses agents.

- [ ] **Step 2: Run and see them fail**

Run: `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_imports_spec.rb`
Expected: FAIL

- [ ] **Step 3: Implement.** Strong params: `params.permit(:kind, :url, settings: { page_ids: [], space_keys: [] })`, sent to the agent as `pageIds` and `spaceKeys`.

- [ ] **Step 4: Run the specs and RuboCop**

Run: `bundle exec rspec spec/requests/api/v1/accounts/ai_agent_imports_spec.rb spec/requests/api/v1/accounts/ai_agent_sources_spec.rb && bundle exec rubocop app/services/magpie/agent_client.rb app/controllers/api/v1/accounts/ai_agents config/routes.rb`
Expected: PASS, no offenses

- [ ] **Step 5: Commit**

```bash
git add app/services/magpie/agent_client.rb app/controllers/api/v1/accounts/ai_agents config/routes.rb spec/requests/api/v1/accounts/ai_agent_imports_spec.rb
git commit -m "feat(ai-agent): proxy content import routes"
```

---

### Task 10: The Content page

**Files:**
- Modify: `app/javascript/dashboard/api/aiAgent.js`, `pages/Content.vue`, `components/SourcesTable.vue`, `i18n/locale/en/aiAgent.json`
- Create: `components/ImportDialog.vue`
- Test: `specs/Content.spec.js`, `specs/ImportDialog.spec.js` (create)

(Paths under `app/javascript/dashboard/routes/dashboard/aiAgent/` unless shown.)

**Interfaces:**
- Consumes: Task 9's routes; `aiAgentAPI.connectApp(provider)` (already used by `AppConnections.vue`).
- Produces:
  - `aiAgentAPI.addImport({ kind, url, settings })`, `aiAgentAPI.importChoices(kind)`, `aiAgentAPI.setImportSettings(id, settings)`
  - `ImportDialog.vue` props `{ kind: String, source: Object|null }`, emits `saved`. Steps: Zendesk shows an address field; other kinds show "Sign in to {name}" (calls `connectApp` and follows `authorize_url`) until connected; Notion and Confluence then show a checkbox list from `importChoices`; Shopify and Intercom import straight after sign-in.

- [ ] **Step 1: Write the failing tests**

```js
it('shows an Import group with five cards', () => { /* Shopify, Zendesk, Intercom, Notion, Confluence */ });
it('opens the picker after coming back from Notion sign-in', async () => {
  // route query ?app=notion&result=connected
  expect(wrapper.findComponent(ImportDialog).props('kind')).toBe('notion');
});
it('shows the count when the limit was reached', () => { /* pages 500, found 812 → "500 of 812 read" */ });
it('shows a reconnect button when sign-in was lost', () => { /* error "Sign in to Shopify again." */ });
it('saves picked pages', async () => { /* addImport called with { kind: 'notion', settings: { page_ids: ['p1'] } } */ });
```

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs/Content.spec.js app/javascript/dashboard/routes/dashboard/aiAgent/specs/ImportDialog.spec.js`
Expected: FAIL

- [ ] **Step 3: Implement.** Copy, under `AI_AGENT.CONTENT.IMPORT`:

| Key | Text |
|---|---|
| `TITLE` | Import |
| `SHOPIFY.BODY` | Products, prices and stock |
| `ZENDESK.BODY` | Articles from a public help center |
| `INTERCOM.BODY` | Help center articles |
| `NOTION.BODY` | Pages you pick |
| `CONFLUENCE.BODY` | Spaces you pick |
| `ZENDESK.LABEL` | Help center address |
| `SIGN_IN` | Sign in to {name} |
| `PICK_PAGES` | Pick the pages Magpie should read. Pages inside them come along. |
| `PICK_SPACES` | Pick the spaces Magpie should read. |
| `IMPORT` | Import |
| `COUNT` | {pages} of {found} read |
| `RECONNECT` | Sign in again |
| `EDIT_PICKS` | Change pages |

A card for a kind the team already imported is shown as added (disabled, "Imported"). Use the existing card markup in `Content.vue`, `woot-modal` or the dialog component the page already uses for websites, and the icons the app already ships.

- [ ] **Step 4: Run the tests and ESLint**

Run: `pnpm test app/javascript/dashboard/routes/dashboard/aiAgent/specs && pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/api/aiAgent.js`
Expected: PASS, no errors

- [ ] **Step 5: Check it in the browser** with the agent's fake providers or a real Zendesk help center: add a Zendesk import, watch it go from reading to ready, turn it off, delete it. Take a screenshot of the Import group and the Notion picker.

- [ ] **Step 6: Commit**

```bash
git add app/javascript/dashboard/api/aiAgent.js app/javascript/dashboard/routes/dashboard/aiAgent app/javascript/dashboard/i18n/locale/en/aiAgent.json
git commit -m "feat(ai-agent): import Shopify, Zendesk, Intercom, Notion and Confluence on Content"
```

---

### Task 11: Settings, docs and cost

**Files:**
- Modify: `docs/magpiereply.md`, the env example files under `deployment/` and `docker-compose*.yaml` that list `SHOPIFY_CLIENT_ID`, `docs/superpowers/plans/2026-12-15-ai-agent-train.md` ("Later plans": mark Stores and imports as done, link this plan)

- [ ] **Step 1: Add every env var Task 1 found** (for example `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`) next to `SHOPIFY_CLIENT_ID`, with one comment line each on where the developer app is made.
- [ ] **Step 2: In `docs/magpiereply.md`,** list the five imports under the AI agent section and add the spec's cost table rows (Voyage first import and daily changes, marked "check").
- [ ] **Step 3: Check links and the diff**

Run: `git diff --stat && grep -n "content-imports" docs/magpiereply.md docs/superpowers/plans/2026-12-15-ai-agent-train.md`
Expected: both files link the plan.

- [ ] **Step 4: Commit**

```bash
git add docs deployment docker-compose*.yaml
git commit -m "docs: content imports settings and running cost"
```
