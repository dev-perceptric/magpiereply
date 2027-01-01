# MCP Sign-in, All Accounts and Setup Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person connects an AI app to MagpieReply once, by signing in, and can then create and train a Magpie for every account they administer.

**Architecture:** The Rails app becomes the OAuth server, because it already holds users, passwords, MFA and roles. The MCP server stays at `agent.magpiereply.com/mcp` and asks Rails who a token belongs to on every request. Anything that creates something in the app runs in Rails, which checks the same token again. Team keys (`mr_mcp_…`) keep working as they do now.

**Tech Stack:** Rails 7.2, Doorkeeper 6.0.1, Vue 3, Hono and Zod in `agent/`, RSpec, Vitest.

**Spec:** There's no separate spec. The Design section below holds the decisions.

## Design

### How a connection works

1. The AI app calls `/mcp` without a token and gets a 401 that points to `/.well-known/oauth-protected-resource/mcp` on the agent's domain.
2. That document names the Rails app as the OAuth server. The AI app reads `/.well-known/oauth-authorization-server` there.
3. The browser opens `/oauth/authorize`, which sends the person to a consent page in the dashboard. They sign in first if they need to, MFA included.
4. They press Allow, and the AI app trades its code for a token that lasts 1 hour and a refresh token.

### Decisions

| Question | Decision | Why |
|---|---|---|
| How do AI apps register? | Client ID Metadata Documents only | The MCP spec now deprecates Dynamic Client Registration, Claude supports both, and Doorkeeper has this built in |
| Which AI apps can connect? | Hosts listed in `MCP_CLIENT_HOSTS`, `claude.ai` by default | Otherwise any website could show people our consent page. Other apps can use a key until we add them |
| Which accounts can it reach? | Every account the person administers, including later ones | One sign-in for all apps is the goal. Roles are read live, so losing the role ends access |
| Which accounts are left out? | Suspended ones, and ones that require MFA while the person has none | The same accounts their own API token can't use |
| Can it publish or turn on Auto? | No. New widgets start in Draft | This is the promise on `/features/mcp/` |
| How does a connection end? | The person disconnects it or changes their password | Refresh tokens change on every use |
| Can a key use the new tools? | It gets `list_accounts` and `list_sources` for its own account. It can't create anything | A key belongs to one account and names no person |

### Tools

Scopes are `magpie:read`, `magpie:suggest` and `magpie:manage`. Every tool that works on an account takes `account_id`.

| Tool | Scope | New? |
|---|---|---|
| `list_accounts` | read | Yes |
| `get_train`, `list_change_sets`, `get_spend` | read | Gain `account_id` |
| `list_sources` | read | Yes |
| `propose_changes` | suggest | Gains `account_id` |
| `create_account` | manage | Yes |
| `add_website` | manage | Yes |
| `create_chat_widget` | manage | Yes |

### Left out on purpose

Publishing, Auto mode, deleting anything, reading customer chats, file uploads, connecting Stripe or Linear, the one-button AI setup (it spends about $0.70 of tokens each time), and choosing single accounts on the consent page.

### Running cost

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Servers and Postgres (a few small rows per connection) | $0 more | $0 more |
| Claude tokens (no tool here calls a model) | $0 | $0 |
| **Added** | **$0** | **$0** |

An account made with `create_account` gets the normal 14-day trial and its 300 credits, so replies there cost what any trial costs: usually up to about $15, and at most $40 of AI work a calendar month ($80 if the trial runs over a month end). The daily limit in Task 5 keeps one person's new accounts to 10 a day, so at most $400, or $800 over a month end. While billing is off, there's only a default limit of $50 a month per account. `docs/magpiereply.md` has the table.

## Global Constraints

- Doorkeeper is pinned to `6.0.1`. That version came out on January 1, 2027, so read its changelog and open issues again before you install it.
- Nothing over MCP publishes, turns on Auto, deletes or reads a customer chat.
- OAuth is off until `MAGPIE_MCP_URL` is set on Rails and `MCP_OAUTH=on` on the agent. With both unset, everything behaves as it does today.
- Tokens and codes are stored hashed and never logged. Only S256 PKCE is accepted.
- A token is good only for the resource `MAGPIE_MCP_URL`, which is `https://agent.magpiereply.com/mcp` in production.
- Every Rails endpoint the agent calls needs both the service key (`MAGPIE_AGENT_KEY`) and the person's token. Rails never trusts a user id sent by the agent.
- Claude gives up after 10 seconds on discovery and token requests, and 30 seconds on a refresh.
- User-facing text goes through i18n, English files only, and follows the copy rules in `AGENTS.md`.
- Generate migrations with `bundle exec rails g`. Don't write their versions by hand.
- Commit messages follow Conventional Commits and don't mention Claude.

## Review Focus

1. **A retry after a timeout.** Calling `create_account` or `create_chat_widget` twice returns the first one and never makes a second. (Tasks 5 and 6)
2. **The agent service is down while an account is being made.** The account stays, the answer says Magpie isn't connected yet, and the next tool call connects it. (Task 5)
3. **No `account_id` with several accounts.** The tool refuses and lists the accounts, so a change never lands on the wrong app. (Task 4)
4. **Someone loses their administrator role mid-connection.** The next call to that account is refused. (Task 3)
5. **Signing in halfway through.** After login or MFA, the person lands back on the same consent request with every parameter intact. (Task 2)

## File Structure

| File | Responsibility |
|---|---|
| `config/initializers/doorkeeper.rb` | OAuth settings |
| `app/services/magpie/mcp_oauth.rb` | Whether OAuth is on, the resource, scopes and allowed hosts |
| `app/controllers/oauth/authorizations_controller.rb` | Sends browsers to the consent page, answers it as JSON |
| `app/javascript/dashboard/routes/dashboard/oauth/Authorize.vue` | Consent page |
| `app/services/magpie/mcp_connection.rb` | One token: its user, scopes and reachable accounts |
| `app/controllers/internal/mcp/*` | What the agent calls: session, accounts, websites, chat widgets |
| `app/services/magpie/mcp_account_creator.rb`, `mcp_widget_creator.rb` | Making an account and a widget |
| `agent/src/mcp/oauth.ts` | Asks Rails about a token, serves the resource document |
| `agent/src/mcp/caller.ts` | The caller type, scopes and picking the account |
| `agent/src/mcp/account-tools.ts` | The new tools |
| `agent/src/mcp-server.ts` | Keeps the transport and the existing tools |

---

### Task 1: OAuth server in Rails

**Files:**
- Modify: `Gemfile`, `Gemfile.lock`, `config/routes.rb`, `app/models/user.rb`, `.env.example`
- Create: `config/initializers/doorkeeper.rb`, `app/services/magpie/mcp_oauth.rb`, migrations
- Test: `spec/requests/oauth/metadata_and_token_spec.rb`

**Interfaces:**
- Produces: `Magpie::McpOauth.enabled? → Boolean`, `.resource → String`, `.allowed_client?(client_id) → Boolean`, `SCOPES = %w[magpie:read magpie:suggest magpie:manage]`; the tables `oauth_applications`, `oauth_access_grants` and `oauth_access_tokens`.

- [ ] **Step 1: Write the failing request specs**

With `with_modified_env MAGPIE_MCP_URL: 'https://agent.example.com/mcp', FRONTEND_URL: 'https://app.example.com'`:

| Example | Assertions |
|---|---|
| describes the server | `GET /.well-known/oauth-authorization-server` is 200 with `issuer` `https://app.example.com`, `code_challenge_methods_supported` `['S256']`, `token_endpoint_auth_methods_supported` including `none`, `client_id_metadata_document_supported` `true`, and the three scopes |
| trades a code for a token | 200 with `expires_in` 3600 and a `refresh_token`. The stored token differs from the one returned |
| refuses a wrong `code_verifier` | 400 `invalid_grant` |
| changes the refresh token on use | The second answer holds a new refresh token. Once the new access token has been used, the old refresh token answers `invalid_grant` |
| is off without `MAGPIE_MCP_URL` | The metadata, `/oauth/authorize` and `/oauth/token` answer 404 |
| ends connections on a password change | After `user.update!(password: …)`, every token of that user is revoked |

And for `Magpie::McpOauth.allowed_client?`: true for `https://claude.ai/oauth/claude-code-client-metadata`, false for `https://claude.ai.evil.com/x`, `http://claude.ai/x` and `not a url`.

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/requests/oauth/metadata_and_token_spec.rb`
Expected: FAIL, no route matches.

- [ ] **Step 3: Install Doorkeeper and generate its migrations**

Add `gem 'doorkeeper', '6.0.1'`. Run the generators `doorkeeper:install`, `doorkeeper:migration`, `doorkeeper:pkce`, `doorkeeper:client_id_metadata_documents`, `doorkeeper:resource_indicators` and `doorkeeper:previous_refresh_token`. If the base migration already has a column, skip the generator that would add it again. Add foreign keys from grants and tokens to `users`, and delete both with the user.

- [ ] **Step 4: Configure it**

| Setting | Value |
|---|---|
| `api_only` | on |
| `base_controller` | `'Api::BaseController'` |
| `resource_owner_authenticator` | the signed-in dashboard user |
| `issuer` | `ENV['FRONTEND_URL']` |
| `grant_flows` | `%w[authorization_code]` |
| `force_pkce`, `pkce_code_challenge_methods` | on, `%w[S256]` |
| `client_authentication` | `:none` |
| `access_token_expires_in` | `1.hour` |
| `use_refresh_token`, `hash_token_secrets` | on |
| `default_scopes` | the three scopes |
| `use_client_id_metadata_documents` | `scopes:` the three scopes |
| `allow_client_id_metadata_document` | `Magpie::McpOauth.allowed_client?` |
| `allow_http_loopback_redirect_uris` | `true`, because Claude Code returns to `http://localhost:<port>/callback` |
| `resource_indicator_validator`, `require_resource_indicator` | every resource equals `Magpie::McpOauth.resource`, `true` |

`allowed_client?` needs an `https` URL whose host is in `MCP_CLIENT_HOSTS` (comma-separated, default `claude.ai`). Compare the whole host.

In the routes, call `use_doorkeeper` with `skip_controllers :applications, :authorized_applications, :token_info`, inside a constraint that checks `Magpie::McpOauth.enabled?` on each request. Turn token introspection off.

- [ ] **Step 5: Run the specs and RuboCop**

Run: `bundle exec rspec spec/requests/oauth && bundle exec rubocop config/initializers/doorkeeper.rb app/services/magpie/mcp_oauth.rb`
Expected: PASS, no offenses.

- [ ] **Step 6: Commit** with `feat(mcp): add an OAuth server for AI apps`

---

### Task 2: Consent page

**Files:**
- Create: `app/controllers/oauth/authorizations_controller.rb`, `app/javascript/dashboard/routes/dashboard/oauth/Authorize.vue`, `app/javascript/dashboard/api/oauth.js`
- Modify: `config/routes.rb`, `app/javascript/dashboard/routes/dashboard/dashboard.routes.js`, `app/javascript/dashboard/routes/index.js`, `app/javascript/v3/helpers/AuthHelper.js`, `app/javascript/dashboard/i18n/locale/en/aiAgent.json`
- Test: `spec/requests/oauth/authorizations_spec.rb`, `app/javascript/dashboard/routes/dashboard/oauth/Authorize.spec.js`, and the existing `AuthHelper.spec.js` and `routes/index.spec.js`

**Interfaces:**
- Consumes: Task 1's Doorkeeper setup.
- Produces: `GET /oauth/authorize` (302 to `/app/oauth/authorize` with the same query), `GET /oauth/authorize/details`, `POST` and `DELETE /oauth/authorize` (both answer `{ status: 'redirect', redirect_uri }`), and `isOauthConsentRedirect(url) → boolean` in `AuthHelper.js`.

- [ ] **Step 1: Write the failing Rails specs**

| Example | Assertions |
|---|---|
| sends a browser to the consent page | 302 to `/app/oauth/authorize?<the same query>` without signing in |
| describes the request | Signed in, `details` is 200 with `client: { name, host }`, `redirect_host`, `scopes` and `accounts: [{ id, name }]` |
| needs a dashboard session | `details` and `POST` are 401 when signed out, and 401 with a personal `api_access_token` |
| gives a code | `POST` answers a `redirect_uri` that starts with the registered address and holds `code`, `state` and `iss` |
| says no | `DELETE` answers a `redirect_uri` with `error=access_denied` and the same `state` |
| refuses an unregistered return address | `details`, `POST` and `DELETE` give an error and no `redirect_uri` |
| refuses a blocked client | A `client_id` on another host is refused and never fetched (assert with WebMock) |
| refuses another resource | `resource=https://evil.example/mcp` gives `invalid_target` |

The personal token is refused because a leaked one could otherwise approve new connections by itself.

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/requests/oauth/authorizations_spec.rb`
Expected: FAIL, `details` has no route.

- [ ] **Step 3: Implement `Oauth::AuthorizationsController < Doorkeeper::AuthorizationsController`**

`new` only redirects and skips authentication. `details` uses Doorkeeper's `pre_auth` and `render_error`. `create` and `destroy` stay Doorkeeper's. `accounts` comes from the rules in the Design table, which Task 3 moves into `Magpie::McpConnection`.

- [ ] **Step 4: Write the failing frontend specs**

- `isOauthConsentRedirect` is true for `oauth/authorize?client_id=x`, and false for `//evil.com`, `https://evil.com/oauth/authorize?x`, `oauth/authorize/../x` and an empty string.
- `getLoginRedirectURL({ redirectUrl: 'oauth/authorize?client_id=x&state=a%26b', user })` returns `/app/oauth/authorize?client_id=x&state=a%26b`, for password and MFA logins.
- The dashboard router sends a signed-out visitor on `oauth_authorize` to login with the whole path and query in `redirect_url`. A signed-in person whose account still needs onboarding or billing sees the consent page and isn't moved away.
- The page lists what the app can do, shows the host of `client_id` and of the return address, and disables both buttons while a request runs. Allow calls `POST` and then opens `redirect_uri`. An invalid request shows the error and no Allow button.

- [ ] **Step 5: Build the page and the login return**

Add the route `oauth/authorize` named `oauth_authorize`, outside `accounts/:accountId`, and let it through the guard the way `shopify_select_account` is. Follow the layout of `shopify/SelectAccount.vue`. Use this copy:

| Part | Text |
|---|---|
| Title | `Connect {app} to MagpieReply?` |
| Intro | `{app} will work as you in every account you manage, including ones you add later.` |
| Can | `Read how Magpie is set up`, `Suggest changes for you to review`, `Add accounts, websites and chat widgets` (only the scopes asked for) |
| Can't | `It can't publish changes or read customer chats.` |
| Return line | `You'll go back to {host}.` |
| Buttons | `Allow`, `Cancel` |

- [ ] **Step 6: Run everything for this task**

Run: `bundle exec rspec spec/requests/oauth && pnpm test app/javascript/dashboard/routes app/javascript/v3/helpers && pnpm exec eslint app/javascript/dashboard/routes/dashboard/oauth app/javascript/v3/helpers/AuthHelper.js`
Expected: PASS.

- [ ] **Step 7: Commit** with `feat(mcp): ask people before an AI app connects`

---

### Task 3: Rails answers who a token belongs to

**Files:**
- Create: `app/services/magpie/mcp_connection.rb`, `app/controllers/internal/mcp/base_controller.rb`, `app/controllers/internal/mcp/sessions_controller.rb`
- Modify: `config/routes.rb`, `config/initializers/rack_attack.rb`, `app/controllers/oauth/authorizations_controller.rb`
- Test: `spec/services/magpie/mcp_connection_spec.rb`, `spec/requests/internal/mcp/session_spec.rb`

**Interfaces:**
- Produces: `Magpie::McpConnection.find(token) → McpConnection | nil`, `#user`, `#client_name`, `#allows?(scope)`, `.accounts_for(user) → ActiveRecord::Relation<Account>`, `#account(id)` (raises `ActiveRecord::RecordNotFound`).
- Produces: `GET /internal/mcp/session`, with the headers `Authorization: Bearer <MAGPIE_AGENT_KEY>` and `X-Mcp-Token: <token>`, answering:

```json
{ "user": { "id": 7, "name": "Ada" }, "client_name": "Claude Code", "scopes": ["magpie:read"], "accounts": [{ "id": 4, "name": "Capybaroar" }] }
```

- [ ] **Step 1: Write the failing specs**

| Example | Assertions |
|---|---|
| answers the person and their accounts | Exactly the JSON above for an administrator of one account |
| leaves out accounts they can't manage | Not listed: an account where they're an agent, a suspended one, and one that enforces MFA while they have none |
| follows a role change right away | Listed, then `account_user.update!(role: :agent)`, then not listed |
| refuses a bad token | 401 for an expired, revoked, unknown or missing token, and for one made for another resource |
| refuses a bad service key | 401 with a wrong key, a missing key, and when `MAGPIE_AGENT_KEY` is blank |
| slows down one connection | Call 121 within a minute answers 429, and another token still gets 200 |

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/services/magpie/mcp_connection_spec.rb spec/requests/internal/mcp`
Expected: FAIL, uninitialized constant.

- [ ] **Step 3: Implement**

Compare the service key with `ActiveSupport::SecurityUtils.secure_compare`. Look tokens up with `Doorkeeper::AccessToken.by_token`, then check `accessible?` and the resource. The Rack::Attack throttle covers `/internal/mcp`, keyed by the SHA-256 of `X-Mcp-Token`, 120 a minute, because one tool call can make two requests. Use `accounts_for` in `details` from Task 2.

- [ ] **Step 4: Run the specs**

Run: `bundle exec rspec spec/services/magpie/mcp_connection_spec.rb spec/requests/internal/mcp spec/requests/oauth`
Expected: PASS.

- [ ] **Step 5: Commit** with `feat(mcp): tell the agent service whose token it has`

---

### Task 4: MCP server accepts sign-in and works across accounts

**Files:**
- Create: `agent/src/mcp/oauth.ts`, `agent/src/mcp/caller.ts`, `agent/src/mcp/account-tools.ts`
- Modify: `agent/src/mcp-server.ts`, `agent/src/drafting/mcp-keys.ts`, `agent/src/http.ts`, `agent/src/api.ts`, `agent/src/config.ts`
- Test: `agent/test/mcp-oauth.test.ts`, `agent/test/mcp-server.test.ts`

**Interfaces:**
- Consumes: `GET /internal/mcp/session` from Task 3.
- Produces:

```ts
export type Scope = 'magpie:read' | 'magpie:suggest' | 'magpie:manage';
export interface McpAccount { id: number; name: string }
export interface McpCaller { kind: 'key' | 'oauth'; name: string; scopes: Scope[]; accounts: McpAccount[]; token: string | null }
export function pickAccount(caller: McpCaller, accountId?: number): McpAccount;              // throws ToolError
export function teamIdFor(db: Db, account: McpAccount): Promise<number>;                      // throws ToolError
export interface OauthDeps { appUrl: string; serviceKey: string; issuer: string; resource: string; fetchFn?: typeof fetch }
export function oauthCaller(deps: OauthDeps, token: string): Promise<McpCaller | 'busy' | 'unavailable' | null>;
export function callApp<T>(deps: OauthDeps, caller: McpCaller, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T>;
```

`ToolError` moves to `caller.ts`.

- [ ] **Step 1: Write the failing tests, with a fake `fetchFn` for Rails**

| Test | Assertions |
|---|---|
| points to the sign-in | No token: 401 with `WWW-Authenticate: Bearer resource_metadata="https://agent.example.com/.well-known/oauth-protected-resource/mcp", scope="magpie:read magpie:suggest magpie:manage"` |
| describes the resource | `/.well-known/oauth-protected-resource/mcp` and the same path without `/mcp` answer `{ resource, authorization_servers: [issuer], scopes_supported, bearer_methods_supported: ['header'] }` |
| keys work as before | Every existing test in `mcp-server.test.ts` passes, and a `mr_mcp_` token never calls Rails |
| OAuth off | 401 with plain `Bearer`, and both documents answer 404 |
| Rails is down or slow | 503 with `retry-after`, never 401, so the AI app keeps its sign-in |
| Rails says 429 | 429 with `retry-after: 60` |
| lists accounts | `{ accounts: [{ id, name, connected, mode }] }`, with `connected: false` and `mode: null` for one without a team |
| needs to know which account | Two accounts and no `account_id`: a tool error that starts `Choose an account with account_id.` and lists both ids and names |
| uses the only account | One account and no `account_id`: works |
| refuses someone else's account | `account_id` outside the list: `You can't manage account 99 with this connection.` and no database write |
| keys stay in their account | A key with another account's id gets the same refusal |
| an account without Magpie | `Magpie isn't connected to this account yet. Add a website or a chat widget first.` |
| signs the suggestion | `propose_changes` over OAuth saves `created_by` as `Ada (Claude Code)` |
| lists sources | `{ sources: [{ id, kind, name, status, pages, error }] }`, where `name` is the title, file name or URL |
| hides what a scope doesn't allow | With only `magpie:read`, `tools/list` leaves out `propose_changes`, and calling it is refused |

- [ ] **Step 2: Run them to see them fail**

Run: `cd agent && npm test -- mcp-oauth mcp-server`
Expected: FAIL, `mcp/oauth.js` not found.

- [ ] **Step 3: Implement**

- A token that starts with `mr_mcp_` goes to `teamForMcpKey`, and everything else goes to `oauthCaller`. Keys map to scopes: `read` gives `magpie:read`, and `suggest` adds `magpie:suggest`. `teamForMcpKey` also returns the account's name.
- Each tool has a `scope` in place of `readOnly`. `readOnlyHint` is true for `magpie:read`.
- `account_id` is an optional positive integer, described as `Which account, from list_accounts. Needed when you manage more than one.`
- Don't cache the session answer, so a lost role or a disconnect counts on the next call.
- `oauthCaller` gives up after 8 seconds and `callApp` after 14, one second before Rails stops a request.
- Config: `MCP_OAUTH: z.enum(['on', 'off']).default('off')`, which needs `INTERNAL_API_KEY`. The resource is `PUBLIC_URL` plus `/mcp`, the issuer is `APP_PUBLIC_URL ?? APP_URL`, and calls go to `APP_URL`.

- [ ] **Step 4: Run all agent tests and the type check**

Run: `cd agent && npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit** with `feat(mcp): sign in once and work on every account`

---

### Task 5: `create_account` and `add_website`

**Files:**
- Create: `app/services/magpie/mcp_account_creator.rb`, `app/controllers/internal/mcp/accounts_controller.rb`, `app/controllers/internal/mcp/websites_controller.rb`
- Modify: `config/routes.rb`, `config/locales/en.yml`, `agent/src/mcp/account-tools.ts`
- Test: `spec/requests/internal/mcp/accounts_spec.rb`, `spec/requests/internal/mcp/websites_spec.rb`, `agent/test/mcp-account-tools.test.ts`

**Interfaces:**
- Consumes: `McpConnection` (Task 3), `callApp` and `pickAccount` (Task 4), `AccountBuilder`, `Magpie::AiAgent#ensure_connected`, `Magpie::AgentClient#add_website`.
- Produces: `POST /internal/mcp/accounts` `{ name }` → `{ account: { id, name }, created, connected, trial_ends_at, url }`, and `POST /internal/mcp/accounts/:account_id/websites` `{ url }` → `{ source: { id, url, status } }`.
- Produces: the tools `create_account({ name })` and `add_website({ account_id?, url })`.

- [ ] **Step 1: Write the failing Rails specs**

| Example | Assertions |
|---|---|
| makes an account | 201. The person is its administrator, `onboarding_step` is gone, and `connected` is true |
| returns the same one on a retry | The same name again, with other capitals or spaces around it: 200, the same id, `created: false`, and `Account.count` unchanged |
| two retries at once | Both requests answer the same account. Lock the user's row while checking and creating |
| survives an unreachable agent service | `AgentClient::Error` on connect: 201 with `connected: false`, and the account exists |
| stops at the daily limit | The 11th new account in 24 hours answers 422 with `You can add 10 accounts a day this way. Try again tomorrow.` |
| follows the sign-up switch | 403 when `GlobalConfigService.account_signup_enabled?` is false |
| needs the scope | 403 without `magpie:manage`, for both endpoints |
| checks the name | 422 when blank or over 255 characters |
| adds a website | Connects the account first if needed, then 201 with `status: 'reading'` |
| passes on a refusal | `Rejected` keeps its status and sentence, such as `That website is already added.` |
| refuses another account | 404 for an account outside `accounts_for(user)` |

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/requests/internal/mcp`
Expected: FAIL, no route matches.

- [ ] **Step 3: Implement the Rails side**

`Magpie::McpAccountCreator.new(connection:, name:).perform → { account:, created:, connected: }`. Create through `AccountBuilder` with `user:` and `email:`, so the trial starts as usual. Save `created_via: 'mcp'` in the account's `custom_attributes`, and count those for the limit. Connect after the transaction commits, because that step calls another service. `url` is `/app/accounts/:id/ai-agent` on `FRONTEND_URL`.

- [ ] **Step 4: Write the failing tool tests, then add the tools**

- Both tools are missing from `tools/list` for a key and for an OAuth caller without `magpie:manage`.
- `create_account` sends the token in `X-Mcp-Token`, and returns Rails' answer plus `next: 'Add the website with add_website, then suggest its training with propose_changes.'`
- When `connected` is false, `next` is `Magpie isn't connected yet. add_website will try again.`
- A 4xx from Rails becomes a tool error with Rails' sentence. A 5xx or a timeout becomes `This may have worked. Check with list_accounts before you try again.`
- The description of `create_account` reads: `Make a new MagpieReply account for one brand or app. It starts a free trial. Ask the person before you use this.`

- [ ] **Step 5: Run both suites**

Run: `bundle exec rspec spec/requests/internal/mcp && (cd agent && npm test)`
Expected: PASS.

- [ ] **Step 6: Commit** with `feat(mcp): add accounts and websites from an AI app`

---

### Task 6: `create_chat_widget`

**Files:**
- Create: `app/services/magpie/mcp_widget_creator.rb`, `app/controllers/internal/mcp/chat_widgets_controller.rb`
- Modify: `config/routes.rb`, `agent/src/mcp/account-tools.ts`
- Test: `spec/requests/internal/mcp/chat_widgets_spec.rb`, `agent/test/mcp-account-tools.test.ts`

**Interfaces:**
- Consumes: `McpConnection`, `callApp`, `Channel::WebWidget#web_widget_script`, `Magpie::AiAgent#update_inbox(inbox, { mode: 'draft' })`.
- Produces: `POST /internal/mcp/accounts/:account_id/chat_widgets` → `{ inbox: { id, name }, created, magpie_mode, script }`, and the tool `create_chat_widget({ account_id?, website_url, name?, welcome_title?, welcome_tagline?, color? })`.

- [ ] **Step 1: Write the failing specs**

| Example | Assertions |
|---|---|
| makes a widget in Draft | 201, one `Channel::WebWidget`, `magpie_mode: 'draft'`, and `script` holds its `website_token` |
| never starts in Auto | `mode: 'auto'` in the body is ignored, and `AgentClient` gets `draft` |
| fills in what's missing | `name` becomes the website's host, and `color` becomes `#0b8168` |
| returns the same one on a retry | The same website with a trailing slash or other capitals in the host: 200, `created: false`, the same inbox, and its current mode left alone |
| survives an unreachable agent service | 201 with `magpie_mode: null`. A second call turns Draft on for that same inbox |
| checks input | 422 for a URL that isn't http or https, and for a color that isn't `#rrggbb` |
| stays in the person's accounts | 404 for another account, 403 without `magpie:manage` |

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/requests/internal/mcp/chat_widgets_spec.rb`
Expected: FAIL, no route matches.

- [ ] **Step 3: Implement `Magpie::McpWidgetCreator.new(account:, user:, attributes:).perform`**

Create the channel and the inbox in one transaction, with the account's row locked while you look for an existing widget. Turn on Draft after it commits. An existing widget only gets Draft when it has no Magpie bot link yet.

- [ ] **Step 4: Add the tool and its tests**

It returns Rails' answer plus `next: 'Paste the script before </body> on the website. Magpie drafts replies, and a person sends them until the team turns on Auto.'` The error rules are the same as in Task 5.

- [ ] **Step 5: Run both suites**

Run: `bundle exec rspec spec/requests/internal/mcp && (cd agent && npm test)`
Expected: PASS.

- [ ] **Step 6: Commit** with `feat(mcp): add a chat widget from an AI app`

---

### Task 7: See and disconnect AI apps

**Files:**
- Create: `app/controllers/api/v1/profile/mcp_connections_controller.rb`, `app/javascript/dashboard/routes/dashboard/settings/profile/ConnectedAiApps.vue`
- Modify: `config/routes.rb`, `app/javascript/dashboard/routes/dashboard/settings/profile/Index.vue`, `app/javascript/dashboard/routes/dashboard/aiAgent/components/McpAccessCard.vue`, and the English locale files
- Test: `spec/requests/api/v1/profile/mcp_connections_spec.rb`, `ConnectedAiApps.spec.js`, `McpAccessCard.spec.js`

**Interfaces:**
- Produces: `GET /api/v1/profile/mcp_connections` → `{ enabled, url, connections: [{ id, name, host, connected_at }] }`, where `id` is the OAuth application's id, and `DELETE /api/v1/profile/mcp_connections/:id` → 200.

- [ ] **Step 1: Write the failing specs**

- The list shows one row per app, however many tokens it has, and nobody else's connections.
- Deleting revokes that app's tokens and unused codes for this person only. The next `GET /internal/mcp/session` with the old token is 401, and the refresh token answers `invalid_grant`.
- Another person's connection answers 404.
- The profile section asks before it disconnects, and is hidden when `enabled` is false.
- The MCP card shows the address and `Sign in with your MagpieReply login when your AI app asks.` above the keys when `enabled` is true. Otherwise it looks as it does now.

- [ ] **Step 2: Run them to see them fail**

Run: `bundle exec rspec spec/requests/api/v1/profile/mcp_connections_spec.rb`
Expected: FAIL, no route matches.

- [ ] **Step 3: Implement, following `profile/sessions_controller.rb` and `ActiveSessions.vue`**

- [ ] **Step 4: Run the tests and linters**

Run: `bundle exec rspec spec/requests/api/v1/profile && pnpm test app/javascript/dashboard/routes/dashboard/settings/profile app/javascript/dashboard/routes/dashboard/aiAgent && pnpm exec eslint app/javascript/dashboard/routes/dashboard/settings/profile`
Expected: PASS.

- [ ] **Step 5: Commit** with `feat(mcp): let people disconnect AI apps`

---

### Task 8: Docs, website and release

**Files:**
- Create: `docs/decisions/0003-mcp-sign-in.md`
- Modify: `docs/magpiereply.md`, `docs/hostinger.md`, `website/src/pages/features/mcp.mjs`, `website/src/pages/product/security.mjs` where it mentions MCP, and the built HTML

- [ ] **Step 1: Write the decision record** from the Design section, and add the new settings and the cost table to the docs.

- [ ] **Step 2: Release with OAuth off.** Check that `/mcp` still works with a key, and that `/.well-known/oauth-protected-resource/mcp` answers 404.

- [ ] **Step 3: Turn it on.** Set `MCP_OAUTH=on` on `agent-api`, then `MAGPIE_MCP_URL=https://agent.magpiereply.com/mcp` on `web` and `worker`. The other way round, the dashboard would show sign-in before the agent offers it. Do the to-do in `docs/hostinger.md` ("Turning on sign-in for AI apps") first.

- [ ] **Step 4: Try it for real, in Claude Code and on claude.ai**

```bash
claude mcp add --transport http magpie https://agent.magpiereply.com/mcp
```

Connect once in each. Check that the consent page names the right app, that `list_accounts` shows the accounts you manage, and that a refresh works after an hour. On a test account, run `create_account`, `add_website`, `propose_changes` and `create_chat_widget`, then confirm nothing went live. Disconnect from the profile page and confirm the next call asks for sign-in. If an app is refused, read its `client_id` host and whether it sent `resource` before you change a setting.

- [ ] **Step 5: Update the website once Step 4 passes.** Change the terminal example, the tool list, "Can it read our customer conversations?" and the key section in `mcp.mjs`, so they cover sign-in and the new tools. Build with `cd website && node src/build.mjs`, and commit the page and its HTML together.

- [ ] **Step 6: Commit** with `docs(mcp): explain sign-in and the new tools`

**To undo it:** clear `MAGPIE_MCP_URL` on `web` and `worker`, then set `MCP_OAUTH=off` on `agent-api`, so the dashboard stops showing sign-in first. Keys keep working, and accounts and widgets already made stay.
