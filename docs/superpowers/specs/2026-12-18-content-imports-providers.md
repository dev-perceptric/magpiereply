# Content imports: what each provider's sign-in and read calls are

Checked 2026-12-18 against each vendor's own docs and live metadata (read-only requests, no sign-in). Anything not confirmed on a vendor page or a live response is marked **check**.

## Read this first: Shopify cannot be read with the current sign-in

The `shopify` provider in `agent/src/apps.ts` points at `https://mcp.shopify.com/mcp`. That is the wrong server for store data.

- `POST https://mcp.shopify.com/mcp` answers 404. The server answers at `https://mcp.shopify.com/` (root).
- It is a "start a business" server. Its own instructions say it makes a new preview store and that "There is no sign-in." Its tools are `find_mock_shops`, `create_store`, `store_info`, `graphql_schema`, `graphql_query`, `graphql_mutation`, `theme_*` and `use_skill`. Every store tool takes a `store` that must be a store created in that same conversation. `store_info` says that once a store is saved to a Shopify account, "these tools can no longer change it."
- It publishes no OAuth metadata (`/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server` both answer 404), so `discover()` would throw "Shopify didn't describe its sign-in."

So a team's real store cannot be listed through this server or a token from the existing flow. The right path is the store's own Admin GraphQL API with a per-store OAuth token (see Shopify below). That needs a different sign-in (per-shop URLs, no PKCE, no dynamic registration, an HMAC-signed callback), so it does not fit `discover()` / `clientFor()` as written. The plan needs a decision before Task 5 (Shopify).

## Summary

| Provider | Server / API | Self-registration? | Read path | Page size | Body | Needs a site id? |
|---|---|---|---|---|---|---|
| Shopify | Not `mcp.shopify.com`. Use `https://{shop}.myshopify.com/admin/api/<version>/graphql.json` | No. Developer app per Shopify Partners (`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`), per-shop OAuth | `products` query, scope `read_products` | up to 250 per page (docs); 25,000 cap | Plain text + HTML | Yes: shop domain, typed by the team |
| Zendesk | `https://{host}/api/v2/help_center/{locale}/articles.json` | No sign-in | REST, public help centers | 100 | HTML | Host and locale |
| Intercom | `https://mcp.intercom.com/mcp` (EU: `mcp.eu.intercom.com`) | Yes (live `registration_endpoint`) | Tools `list_articles`, `get_article` | 150 | HTML | No |
| Notion | `https://mcp.notion.com/mcp` | Yes (live `registration_endpoint`) | Tools `notion-search`, `notion-fetch` | search up to 50 | Notion Markdown | No |
| Atlassian | `https://mcp.atlassian.com/v2/mcp` (v1 still answers) | Yes (live `registration_endpoint`) | Tools `listConfluenceSpaces`, `listConfluenceContent`, `getConfluenceContent` | **check** | **check** | Yes: `cloudId` from `getAccessibleAtlassianResources` |

All three MCP servers accept `token_endpoint_auth_method: none` and PKCE `S256`, which is what `clientFor()` registers with. Their token endpoints take `resource` (the protected resource URL below). The live metadata for each is in its section.

## Shopify

**Sign-in (per-store OAuth, not MCP).**
- Authorize: `https://{shop}.myshopify.com/admin/oauth/authorize` with `client_id`, `scope=read_products`, `redirect_uri`, `state`. Token: `POST https://{shop}.myshopify.com/admin/oauth/access_token`. Source: shopify.dev authorization code grant page.
- Shopify returns an `hmac` on the callback; verify it with the client secret. The page does not mention PKCE: **check**.
- New apps must send `expiring=1` on the token request. Access token lasts 3600 s; refresh token 90 days (7,776,000 s). Each refresh returns a new pair, so store both. A 401 on refresh means the shop owner must sign in again.
- There is no dynamic registration. Env vars stay `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`. The Shopify app's redirect URL must be `<publicUrl>/connect/callback`.
- Shop domain: not discoverable. The team types it (`name.myshopify.com`) before sign-in; the authorize and token URLs are built from it, so `connections` needs a column to keep it. **check**: whether Shopify accepts a custom domain here (the docs say `.myshopify.com`).

**Read path.** GraphQL Admin API `products(first: 250, after: $cursor, query: "status:active", sortKey: UPDATED_AT, reverse: true)`, selecting `pageInfo { hasNextPage endCursor }`. Fields to select: `title`, `description`, `descriptionHtml`, `productType`, `vendor`, `tags`, `onlineStoreUrl`, `handle`, `updatedAt`, `priceRangeV2`, `totalInventory`, `variants`. The products page confirms the `query` filter and pagination args but not the `UPDATED_AT` sort key, `descriptionHtml`, `onlineStoreUrl` or the `variants` field: **check** each against the pinned API version's schema. API version string: **check**.
- Page size: connections return at most 250 (pagination page). A page over 100 items is refused by the `graphql_query` tool on `mcp.shopify.com`, but that does not apply to the Admin API directly.
- Cap: 25,000 objects per array. Not a problem for the 500 limit.
- Rate limit: cost-based leaky bucket. The docs sample shows `maximumAvailable` 2000, `restoreRate` 100 points per second, and a max single-query cost of 1000 (`MAX_COST_EXCEEDED`). Per-plan values are on a separate page: **check**. When throttled, the response carries a `THROTTLED` error; back off 1 second (Shopify's advice).
- Body format: product `description` is plain text, `descriptionHtml` is HTML.

**Extras seen, not vendor-documented (marked check).** Public stores answer `GET https://{domain}/products.json?limit=250&page=N` with no sign-in (tested on two stores). It is not in Shopify's docs and stores can disable it, so do not build on it. Shopify's newer Storefront MCP lives at `https://{shop}/api/ucp/mcp` (old `/api/mcp` tools were removed per shopify.dev; a test of `/api/mcp` on three stores returned only one tool, `search_shop_policies_and_faqs`). It searches, it does not list: not suitable.

## Zendesk (no sign-in)

- Read: `GET https://{host}/api/v2/help_center/{locale}/articles.json?page[size]=100`. The `{locale}` segment is required for anonymous callers. Without it the live test got a 301.
- Locales: `GET https://{host}/api/v2/help_center/locales.json` answers `{"locales":[...],"default_locale":"en-us"}`. Use `default_locale` (confirmed live).
- Confirmed live on `support.zendesk.com` with no credentials: 200, JSON with `articles`, `meta`, `links`.
- Paging (cursor, recommended): add `page[size]` (max 100). The answer has `meta.has_more`, `meta.after_cursor` and `links.next`. Follow `links.next` until `has_more` is false (confirmed live). Offset paging (`per_page=100`, `page`, `next_page`, `count`) works but stops at 10,000 records.
- Newest first: `sort_by=updated_at&sort_order=desc` is documented; the live call accepted it. With cursor paging the sort params must be re-checked: **check**.
- Article fields confirmed live: `id`, `title`, `html_url`, `updated_at`, `draft`, `locale`, `body` (HTML). Only published articles show for anonymous callers (the vendor page says the response "lists only the articles that the requesting ... anonymous user can view"). Still skip `draft: true` to be safe.
- Rate limit: 10,000 requests per window shown in `x-rate-limit` on a live answer (**check** what window applies to anonymous calls). Zendesk's page lists 200 to 2,500 requests per minute by plan for signed-in callers; Help Center limits are separate from Support API limits. On 429 read `Retry-After` (seconds).
- Private help center: **check**. The docs say the answer includes only what the requester can see, and do not say what a closed help center returns. Expect 401 or 403, not an empty list; a nonexistent subdomain answered 404. Plan: treat 401, 403 and 404 as "This help center isn't public" and an empty `articles` list as "Nothing to import was found."
- Address normalization: strip `/hc/...` and trailing slashes, keep origin only. `https://help.example.com/hc/en-us` becomes `https://help.example.com`.

## Intercom

- MCP URL: `https://mcp.intercom.com/mcp` (US). EU: `https://mcp.eu.intercom.com/mcp` (its protected-resource metadata also answers 200). AU workspaces are not supported (Intercom's page). Which region a team is in: **check** (no signal in the token; may need a region choice in the dialog).
- Live metadata: protected resource `https://mcp.intercom.com/mcp`, auth server `https://mcp.intercom.com`, scopes `mcp`, `operator`, endpoints `/authorize`, `/token`, `/register`. Self-registration works, with `none` auth. Set `scope: 'mcp'` in `PROVIDERS`; `operator` is only for Fin Operator tools. No env vars needed.
- Actions run as the signing teammate. The sign-in needs a teammate who can see articles: **check** the permission.
- Tools (Intercom's MCP page):
  - `list_articles` args `page` (default 1), `per_page` (1 to 150, default 25). Page-based.
  - `get_article` args `id`, optional `locale`.
  - `search_articles` args `phrase`, `state` (`published` or `draft`), `help_center_id`.
  - `fetch` and `search` do not cover articles.
- The shape of the `list_articles` answer (which keys hold the list, total pages, and whether `body` is included in the list or only in `get_article`) is not on the page: **check** by calling `tools/list` and one real call during Task 8.
- Body is HTML (`create_article` takes HTML `body`). Published only: `list_articles` has no `state` arg, so check each article's `state` field: **check**. Article URL for answers: **check** the `url` field.
- Rate limit: the page says Intercom API limits apply and gives no numbers: **check**.

## Notion

- MCP URL: `https://mcp.notion.com/mcp`. Live metadata: protected resource `https://mcp.notion.com/mcp`, auth server `https://mcp.notion.com`, scope `default`, `/authorize`, `/token`, `/register`, PKCE `S256`, auth methods include `none`. Self-registration works. No env vars needed.
- `notion-search`: finds pages and databases by keyword or title; up to 50 results; filters by location (page, data source, teamspace), creator, date. Filters by editor, last-edited date and sort by date need Business or Enterprise; other plans drop them and add a `notices` array. Exact argument names and the page-through mechanism for results: **check** (reference page lists them in prose only).
- `notion-fetch`: takes a page, database or data source URL or ID. It returns `path`, `page_last_edited_at`, the page text in Notion's Markdown, and, for big pages, `truncated: true` with `unknown_block_ids` (pass one back to fetch that subtree). Argument name is `id` (the page text says "by its URL or ID", and "pass `id: "memory"`").
- Picker list: `notion-list-pages` with `source` of `recent`, `favorites`, `shared` or `private`, `limit` 1 to 200 (default 50), `cursor` from `nextCursor`. Results have `type` (`page` or `database`), `url`, `title`. Note this lists the signed-in user's sidebar only, so it will miss pages the user can reach elsewhere; combine with `notion-search` for the picker: **check**.
- Child pages: whether `notion-fetch` text names child pages with URLs so the reader can follow them: **check**. If not, use `notion-search` with a page-location filter.
- Body: Notion Markdown (not blocks, not HTML), so the reader can skip the HTML conversion for Notion. Page text limit: about 20,000 records before truncation.
- Rate limit: per connection 180 requests per minute (600 on Business and Enterprise), per 60-second window; separate shared workspace limit. On 429 the MCP returns a tool error with `code: "rate_limited"`, `retry_after_seconds`, `rate_limit_reason`; it only retries once itself when the wait is 2 seconds or less. A third-party post claims search has a tighter 20 calls per 10 seconds: **check** (not on Notion's pages).

## Atlassian (Confluence)

- MCP URL: current is `https://mcp.atlassian.com/v2/mcp` (Atlassian's getting-started page). `https://mcp.atlassian.com/v1/mcp` also answers 401 and has its own metadata; per Atlassian, from 1 March 2027 v1 starts exposing v2 tools. The older `/v1/sse` still answers 401 too. Use v2.
- Live metadata for v2: resource `https://mcp.atlassian.com/v2/mcp`, auth server `https://auth.atlassian.com/VCeDsk8ZHncYF1g234fKtc4lNipbBhu3` (has a path). `discover()` finds it because `wellKnown()` keeps the path; the issuer metadata answers at `https://auth.atlassian.com/.well-known/oauth-authorization-server/<path>` (tested). The metadata has `registration_endpoint` `https://auth.atlassian.com/<path>/dcr/register`, token `https://auth.atlassian.com/oauth/token`, auth methods include `none`, PKCE `S256`. Self-registration works. No env vars needed. Atlassian says custom client ids are not allowed for the hosted server (third-party report): **check**.
- Scopes (v2 live list, Confluence ones): `read:confluence:agent-interface`, `search:confluence:agent-interface`, plus `read:me` and `offline_access` (needed for a refresh token). Set `scope: 'read:me offline_access read:confluence:agent-interface search:confluence:agent-interface'`. Do not ask for write scopes. Whether `scope` on the registration call is required: **check**.
- Site id: every tool needs a `cloudId`. Get it from `getAccessibleAtlassianResources` (no args, lists sites with `cloudId`). If the user has more than one site, the dialog must ask which. Confirmed on Atlassian's tools page.
- Tools (Atlassian's supported-tools page, v2): `listConfluenceSpaces`, `getConfluenceSpace`, `listConfluenceContent` ("lists one content type within a space"), `getConfluenceContent` ("reads any content type"), `searchConfluence` (CQL). The page does not publish argument names or answer shapes, so the names below are guesses until `tools/list` is called after a real sign-in: **check** (`cloudId`, a space id, a content type such as `page`, a page id, a paging cursor and limit).
- Body format: **check** (the v2 page does not say; REST would give storage format or ADF, and the MCP likely returns Markdown or ADF). Task 8 must look at one real answer before choosing the converter.
- Paging and rate limit: paging **check**. Rate limit: Atlassian publishes none for MCP; a community answer cites 10,000 per hour (not Atlassian staff): **check**.
- Fallback if tool schemas disappoint: the Confluence REST API (`GET /wiki/api/v2/spaces`, `/wiki/api/v2/spaces/{id}/pages?body-format=storage`) needs a different token and a different resource (`api.atlassian.com`). The `agent-interface` MCP scopes are not documented to work on REST: **check**. Do not rely on it.

## What this means for the plan

1. **Shopify** (decision needed from Vincent before Task 5): the existing `shopify` provider cannot read a real store. Options: (a) a new per-shop OAuth flow plus Admin GraphQL reader (needs a shop-domain field and HMAC check; new code in `apps.ts` or a separate Shopify module), (b) read public `products.json` with no sign-in (undocumented, can be turned off). The `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` env vars still apply for (a), but the Data page's "Shopify" app (live lookups through `mcp.shopify.com`) is a separate question: it signs in to nothing and should probably be removed.
2. **Intercom, Notion, Atlassian** can use the existing flow unchanged (self-registration, `resource` honored). Their tool argument names and answer shapes still have to be read from a real `tools/list` and one real call before Tasks 7 and 8 fix the code; the readers should log the tool list once on failure.
3. **Zendesk** needs nothing from the existing flow.
