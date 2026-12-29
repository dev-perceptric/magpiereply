# MagpieReply Development Guidelines

MagpieReply is a fork of Chatwoot's open source core. Read [docs/magpiereply.md](docs/magpiereply.md) first: it lists what changed from upstream, how to pull in upstream updates and the running cost.

## MagpieReply rules

- There is no `enterprise/` folder. Chatwoot's paid code is not part of this repo, so never add it back or copy code from it. Where the sections below mention Enterprise, ignore them.
- New user-facing copy says MagpieReply. For text that should follow a customer's own installation name, use `replaceInstallationName`, which swaps both "MagpieReply" and "Chatwoot".
- Keep technical names (`X-Chatwoot-*` headers, the `$chatwoot` widget SDK, `ChatwootApp`) as they are; renaming them breaks mobile apps, the SDK and existing installs.
- Brand color is `#0b8168`, a deep green. Text is Hanken Grotesk and titles are Commissioner (`font-display`), in the dashboard, widget, help center and sign-in pages. Use the Tailwind tokens (`n-brand`, `n-blue-*`), never a new hex. The `blue` scale holds the brand green: it keeps the upstream name, so upstream updates still merge.
- The AI Agent area (`app/javascript/dashboard/routes/dashboard/aiAgent/`) uses the same green through `n-teal-*`, plus a color per menu group. Read its [DESIGN.md](app/javascript/dashboard/routes/dashboard/aiAgent/DESIGN.md) before you change how it looks.
- Every feature plan states what it adds to the monthly bill (servers plus every paid service, Claude tokens included) at Beta (50 teams) and Growth (500 teams). Mark prices not confirmed on the vendor's own page as "check".
- PRs don't need a Linear ticket until the team sets one up.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the root and decisions in `docs/decisions/`. See `docs/agents/domain.md`.

# Upstream Chatwoot Guidelines

`CLAUDE.md` is a symlink to this file. Keep shared, repository-wide instructions here and detailed procedures in linked docs. Add nested `AGENTS.md` files only for subtree-specific differences; avoid duplicating root rules.

## Build, Test, and Lint

- **Ruby setup**: Use the version in `.ruby-version` through `rbenv`. Before Ruby commands, run `eval "$(rbenv init -)"`; use `bundle exec` for Rails, RSpec, and RuboCop.
- **Install dependencies**: `bundle install && pnpm install`
- **Run development**: `pnpm dev` or `overmind start -f Procfile.dev`
- **Lint Ruby**: `bundle exec rubocop <changed Ruby files>`; use autocorrection only when intended and inspect its diff.
- **Lint JS/Vue**: `pnpm exec eslint <changed JS/Vue files>`; `pnpm eslint` checks the full frontend.
- **Test Ruby**: `bundle exec rspec spec/path/to/file_spec.rb` (append `:LINE_NUMBER` for one example).
- **Test JS**: `pnpm test <test path>` or `pnpm test:watch`.
- **Seed data**: `bundle exec rails db:seed` for minimal data; `bundle exec rails search:setup_test_data` for search/load scenarios. For richer account data, Super Admin → Accounts → Seed enqueues `Internal::SeedAccountJob`, which uses `Seeders::AccountSeeder`.

## Readability and Scope

- Prefer the smallest production-ready change that solves the current problem. Build for supported callers and realistic production workloads; do not add speculative abstractions, guards, fallbacks, retries, or one-in-a-million edge cases.
- Optimize for understanding on the first read. Use descriptive names, explicit control flow, and ordinary multiline methods/functions. Avoid Ruby endless methods (`def value = expression`), semicolon-packed bodies, and compressed JavaScript functions; do not shorten code merely to fit line or class limits.
- Extract helpers or split files/classes when they clarify responsibilities or remove meaningful complexity. Avoid one-use helpers that only rename an obvious expression.
- Follow RuboCop and ESLint. Refactor responsibilities when size/complexity limits expose a problem; do not disable cops or exclude files to avoid that work. Any unavoidable suppression must be narrowly scoped and explain why the compliant approach is unsuitable.
- Do not introduce `Thread.new` or monotonic-clock APIs such as `Process.clock_gettime(Process::CLOCK_MONOTONIC)` unless necessary and explicitly approved by the user. Prefer existing job/concurrency patterns.
- Remove dead code and superseded implementations; do not keep alternate versions or commented-out logic.

## Dependencies

- Add an npm package, Ruby gem, or other dependency only when necessary. Reuse existing maintained dependencies, standard-library capabilities, or shared utilities first; explain why they or a small, maintainable implementation cannot reasonably meet the requirement.
- Before adding a dependency, verify current upstream maintenance, release activity, community/support health, and security advisories and patch responsiveness. Do not introduce abandoned or unmaintained packages. Prefer a small, readable implementation for behavior we can reasonably own; continue to use maintained, proven libraries for protocol, authentication, and signing rather than hand-rolling them.
- Before upgrading, read release notes, changelogs, and migration guides across the full version jump. Audit every call site, wrapper, configuration, and indirect integration, including framework usage and affected OSS/Enterprise paths, for changed APIs, defaults, error behavior, and deprecations. Update affected code and tests together.
- Verify runtime/framework, peer, and transitive dependency compatibility; inspect manifest and lockfile changes for unintended upgrades. Run focused behavior and integration checks across all affected surfaces to establish compatibility. A successful install or a minor/patch version label is not sufficient evidence that an upgrade is safe.

## Rails, Validation, and Database Queries

- Follow RuboCop (including the 150-character line limit). Use compact namespace declarations such as `class Foo::Bar`, while keeping method bodies multiline.
- Use idiomatic model methods, associations, scopes, and named route helpers. Keep reusable queries and relationship traversal in models/scopes; return an ActiveRecord relation when callers need further filtering or ordering.
- Controllers coordinate requests and responses. Keep request-specific URL generation and presentation in controllers or view helpers.
- Enforce stored-value rules in model validations or existing JSON/JSONB schema validators so all ordinary write paths share them. Do not duplicate the same check in controllers. Validate transient filters, lookups, and service arguments at the request boundary before queries/services use them. Use strong params and existing errors so invalid input returns `422 Unprocessable Entity`.
- Accept only documented input types, shapes, and values. Fix malformed official clients instead of adding compatibility coercions.
- Prefer model-level constraints, associations, and callbacks over new database constraints. Add a database constraint only for a demonstrated integrity need that code-level enforcement cannot adequately cover. For foreign keys, check deletion behavior and production migration/locking risks; existing constraints are not a reason to add more.
- Write application queries, joins, and data migrations with ActiveRecord and Arel. Do not add raw SQL strings, SQL heredocs, `execute`, or raw SQL hidden inside `Arel.sql` to production paths. Keep raw SQL confined to temporary diagnostic or operational scripts; use Rails migration APIs for schema changes.
- Design queries and joins for production scale: use tenant-scoped predicates, appropriate indexes and column order, bounded results/batches, and preloading where needed. Check join cardinality, duplicate rows, N+1 queries, and costly counts/sorts. For material query changes, inspect generated SQL and representative query plans; a small fixture database is not performance evidence.
- Generate migrations with `bundle exec rails g migration <Name>` so their versions are real timestamps. Do not hand-write or round migration versions.
- Enforce eligibility/exclusivity at the earliest shared entry point. Add another guard only for a real independent path that bypasses it.
- Fail visibly for invalid required configuration or impossible setup states. Use required reads (`find`, `find_by!`, required hash keys) for locked/internal configuration; do not silently skip behavior. Add checks only when they meaningfully change behavior, and use existing custom exceptions in `lib/custom_exceptions/` where appropriate.

## Tests and Validation

- Add or update meaningful tests for customer-facing behavior and underlying model, service, job, API, or state changes. Cover the intended success path and relevant failures, permissions, and lifecycle transitions; use enough coverage to establish the behavior, not just the implementation shape.
- For new or changed functionality, map and test every affected surface and consumer, including dashboard, widget/SDKs, APIs, jobs, integrations, real-time events, and OSS/Enterprise paths where relevant. Include shared behavior outside the edited files. Explicitly check whether Super Admin screens, configuration, permissions, or management actions need corresponding changes, and implement and test them when required.
- For a bug fix, add a focused regression that fails for the original behavior and passes with the fix. For core/Enterprise changes, cover the affected edition paths.
- Avoid tests that merely repeat migration declarations, configuration, formatting, or other mechanical changes. Test migration/backfill transformations when they carry meaningful data behavior, and verify operational migration safety separately.
- Run focused specs and linters after code changes. For documentation-only changes, check formatting, links, and the diff. Report checks actually run and any remaining validation gaps.
- Prefer `let` values and direct per-example setup; introduce custom spec helpers only when they remove meaningful repetition or complexity.
- Use `with_modified_env` rather than stubbing `ENV`. In parallel/reloading specs, prefer comparing `error.class.name` over constant class equality when asserting raised errors.
- Keep review-only work read-only unless changes are requested. Use existing specs or temporary probes and report missing regression coverage.

## Code Review Rules

- Apply these checks during implementation and PR review. Report concrete regressions on supported paths, with the trigger, impact, and evidence; distinguish intended behavior from defects. Leave formatting and lint-only findings to CI.
- Name the affected behavior and trace entry points, source of truth, side effects, and consumers across APIs, jobs, supported clients, and Enterprise overlays.
- Inspect unchanged helpers reached by new callers or defaults. Treat valid `false` configuration distinctly from missing values; check repeated reads, cache invalidation, and disabled-feature work.
- Bound database/Redis work, fanout, retries, scheduled jobs, and lock/connection hold time at representative production scale. Green unit tests or the existence of an index do not establish capacity.
- Exercise relevant sequences such as failure → success → failure, new events while quota-held, clock boundaries, and rollback with existing state. Assert exact required values, not merely that something changed.
- Carry deferred concerns through stacked PRs and review the assembled feature when activated. Include scheduled jobs, cached values, and persisted state in rollback/recovery reasoning.
- Review the exact PR head and complete relevant discussion; recheck affected findings if the head changes. A resolved thread is not proof that the failure was fixed.
- Give material findings a failure scenario, disposition, and evidence. Keep the approval/verdict consistent with open blockers. An accepted risk needs an explicit owner, rationale, mitigation, and follow-up or activation condition.
- Read the relevant sections of [Production Reliability](docs/production-reliability.md) when changes affect hot paths, queries, caches, fanout, quotas/retries, recovery, middleware/provider boundaries, or rollout state. Apply checks to actual risks; small changes do not need every protocol.

## Frontend and Styling

- Use Vue Composition API with `<script setup>` at the top, PascalCase component names, camelCase events, and `defineProps` declarations with appropriate types/validation.
- Use existing design-system utilities and shared composables. Use `components-next/` for message bubbles; older message-bubble components are being deprecated.
- Use Tailwind utilities; do not introduce custom/scoped CSS or inline styles. Refer to `tailwind.config.js` for colors and use existing typography utilities.
- Use logical utilities (`ms`, `me`, `start`, `end`) for direction-aware layouts. Use `rem` for arbitrary CSS dimensions, preserving native numeric values required by chart/SVG APIs.
- Extract repeated or domain-specific strings, thresholds, colors, and durations into named constants. Use shared request-cancellation utilities instead of local `AbortController` logic.

## Translations and Branding

- Use i18n for user-facing strings; no bare strings in templates. For product/source-string changes, update only backend `en.yml` and frontend `en.json`; Crowdin and the community handle other locales.
- Crowdin-generated sync PRs may update non-English files; do not flag that alone. Verify that product/brand names, OAuth scopes, API values, and other machine-readable identifiers remain unchanged unless an official localized form exists. Keep newly introduced protected terms in the Crowdin glossary as non-translatable.
- For UI strings that should adapt to branded/self-hosted installations, use `replaceInstallationName` from `shared/composables/useBranding` instead of hardcoded Chatwoot copy.

## Enterprise Compatibility

- Before changing core logic or public APIs, search both `app/` and `enterprise/` for related implementations. Keep request/response contracts compatible and mirror shared-code renames/moves where needed.
- Extend existing OSS functionality for Enterprise through modules (`prepend_mod_with` / `include_mod_with`), hooks, flags, or configuration instead of hardcoding plan/instance-specific behavior in OSS. Put Enterprise-exclusive functionality under `enterprise/`.
- For new endpoints, services, and models, consider the extension points Enterprise needs to avoid hard forks. Put Enterprise specs under `spec/enterprise`, mirroring OSS layout where applicable.
- Follow the [Enterprise development handbook](https://chatwoot.help/hc/handbook/articles/developing-enterprise-edition-features-38).

## AI Models

- Before adding/changing an OpenAI model, check the [deprecations page](https://developers.openai.com/api/docs/deprecations). Do not choose a model with a shutdown date; use its recommended replacement. Select models through `config/llm.yml` and `Llm::FeatureRouter`, not hardcoded names.

## Worktrees

- Use a separate worktree and branch per task; reuse the task's existing worktree when available.
- Keep Codex-specific local setup under `.codex/` and use `Procfile.worktree` for process orchestration.
- The setup in `.codex/environments/environment.toml` should generate per-worktree database names, ports, and Redis DB indexes. Use a distinct Overmind socket/title for each worktree.

## Commits and Pull Requests

- Prefer Conventional Commits: `type(scope): subject` (scope optional). Do not reference Claude in commit messages.
- Every PR must link an associated Linear ticket. Confirm an existing ticket or create the appropriate ticket before opening the PR; do not invent issue references.
- For medium/large features (for example, a new workflow or a change spanning several layers), link the design/PRD/implementation artifact in both the Linear ticket and the PR. Keep those links and the description aligned with the final scope.
- Start the PR description with a short, user-facing explanation of the change. Add a `Closes` section with the Linear ticket and any relevant GitHub issues.
- Follow applicable repository-template sections. For features, include product/UX `How to test` steps; for bug fixes, include `How to reproduce` when useful. Add `What changed` only when it helps review.
- Do not add a `How this was tested` section listing specs/commands; report automated validation in the task handoff instead.

## Articles and blog posts

For articles and blog posts, read the samples in [docs/writing.md](docs/writing.md) and emulate their style. None of the writing rules below apply to them: skip "Warm voice", "Article headings" and "Make articles interesting to read", even where those sections say they cover articles.

## Warm voice for everything people read

This covers articles, blog posts, landing pages, docs, help text, emails, social posts, release notes and any other prose for readers. Buttons, labels and short UI text keep this file's copy rules, and they stay kind and respectful too.

- Write like a friendly expert helping a smart beginner. Readers should feel welcome, respected and helped, and never lectured or rushed.
- Speak to the reader as "you" and use contractions (you're, it's, don't). Use plain 9th grade words, and explain any term a beginner might not know the first time it shows up.
- Mix short and longer sentences, so the writing flows and explains why. Where another rule here asks for short sentences, mix lengths in prose instead.
- Give every tip a reason in the same or next sentence: "Put easy questions first, so people build momentum before the harder ones." Never write two or more bare commands in a row.
- Offer advice gently with "try", "it helps to", "a good rule is" or "you'll usually want". Keep firm wording for steps that truly must happen.
- Keep linking words such as "so", "that way", "for example" and "here's why". Cut stiff ones such as "Furthermore" and "Moreover".
- Keep honest hedges ("usually", "often", "in most cases") when they're true.
- Say kindly when a step is tricky or slow, and describe mistakes with care ("It's easy to...", "A common slip is..."). Never scold, mock or talk down to the reader.
- Be fair to other companies and say what they do well.
- Open with what the reader will gain. End with one helpful next step and a friendly closing line.
- Avoid "not X, Y" and "X, not Y" patterns, groups of three used for rhythm, the word "quietly", hype words (delve, unlock, leverage, seamless, robust, game-changer, supercharge), chatbot lines ("Great question", "Let's dive in"), sarcasm, "obviously", "simply", ALL CAPS and stacked exclamation points.
- Before you finish, reread the piece as a new reader would. Rewrite any line that sounds cold, bossy or scolding, and check that every fact, number, link and heading is still there.

## Article headings are plain labels, with a few natural questions

This covers every H2 and H3 in articles: blog posts, guides, comparisons, alternatives, reviews, pricing posts, free-tool guides and help articles. Landing pages, product pages and UI text keep their own rules. Clio's and Zapier's articles both work this way.

- Use a question only where a reader would naturally ask one: What is X? Why is X important? How does X work? Is X worth it? How much does X cost? Which should you choose? That's usually 1 to 4 in an article, mostly near the top.
- Name everything else plainly: "Lead capture best practices", "Common lead capture mistakes", "Types of lead capture", "The 8 best Typeform alternatives in 2026", "When to stay with Mailchimp".
- In comparisons, name the topic: "Semrush vs Ahrefs keyword research", "Semrush vs Ahrefs pricing". In reviews and pricing posts, name the part or the plan: "Ahrefs Lite plan ($129 a month)".
- Under a "how to" or "mistakes" section, let each H3 say the advice or the mistake itself: "Fix links that point to dead pages", "Treating estimates as exact".
- Put the article's keyword, or a close form of it, in a few main headings, where it reads naturally. Repeating it is fine.
- Plain is right. Never reword a heading to sound fresh or clever, and never write about searchers or the article itself ("Why people look for...", "How we chose...").
- Answer or explain the heading in the first sentence or two under it. If the section covers something else, change the heading. Under a label, don't open with "Yes" or "No", because nobody asked a question.
- FAQ entries are always questions, and none of them repeats a heading.

| Don't write | Write |
|---|---|
| What are the best practices for lead capture? | Lead capture best practices |
| What are common robots.txt mistakes? | Common robots.txt mistakes |
| Semrush vs Ahrefs: which is better for keyword research? | Semrush vs Ahrefs keyword research |
| How people look for a lawyer | Keyword research for law firms |
| Summary: best GEO tools | The best GEO tools |
| How we chose the best GEO tools | What makes the best GEO tool? |

Numbered points ("1. Keep the form short"), step names ("Step 2: ...") and "How to ..." headings are fine. Keep the site's usual capitalization. This rule wins over any skill or guide that asks for all-question, benefit-led or clever article headings.

## Make articles interesting to read

Headings stay plain (see the rule above). The interest goes in the text under them. These habits come from studying a law firm SEO guide by Clio, a legal software company, that explains a dry topic well. We borrow its methods and never its sentences.

- **Open with the reader's goal and what's at stake.** Say what they want and what happens without it, then list what they'll be able to do by the end ("By the end of this guide, you'll know how to...").
- **Answer first, then add the interesting part.** Start each section with a straight answer, then give the catch, the reason or the exception.
- **Follow one example the whole way.** Pick one realistic reader, such as a three-lawyer family firm in Tucson, and bring them back in most sections. Say it's made up the first time.
- **Get inside someone's head.** Write out the questions their customer is silently asking, in that person's own words: "Can I afford this? Will they call me back?"
- **Compare new ideas to everyday things.** One short comparison per hard idea is plenty: "A backlink works a bit like a referral from another lawyer."
- **Ask the reader's next question for them.** A line like "So how do you pick the first page?" carries people from one section to the next. Use it a few times per article.
- **Put numbers in the reader's world.** "$30,000 a year" becomes real as "six extra clients at $5,000 each". Name the source of every outside number.
- **Show the thing.** Give a real title tag, a message to copy or a before and after. If a paragraph has only advice in it, add an example.
- **Drop tips where they're needed.** A short "Tip:" with one useful detail beats a list of tips at the end.
- **Say the honest part.** Tell people what's slow, what may not work and when they don't need this at all. It's often the line they remember.
- **Offer the fork in the road.** Say who can do it alone, who should get help, and which warning signs to look for when hiring.
- **Keep paragraphs to one to three sentences,** and let an aside in brackets sound like a person now and then.

Interest never comes from made-up facts, quotes, clients or results. It also doesn't need hype, worn phrases ("a marathon, not a sprint"), jokes about people or a long story before the answer.

| Flat | Interesting |
|---|---|
| Reviews are important for local rankings. | Two firms sit side by side on the map. One has 4 reviews and the other has 60. Which one would you call first? |
| SEO takes several months. | Plan for several months. That's hard when the bill arrives every month, so agree now on what you'll check at day 30, 60 and 90. |
| Practice area pages should be detailed. | Someone facing a custody hearing wants to know what happens next. Tell them, in order, and your page has already helped. |

Before you finish, read the first two sentences of every section. If a reader could guess them without opening the article, add an example, a number or the honest catch.

### List posts and reviews

These come from studying Zapier's list of IT automation software. A brand's own list-post rules win where they differ.

- **Have a point of view.** Say who would love this tool, who would get annoyed with it, and what surprised you. A page of features leaves the reader to work that out alone.
- **Only claim what really happened.** Write "we tested" when someone on the team used it. Otherwise say how you looked: help docs, demo videos, plan pages, user reviews. Zapier's writer admits which way it was, and it makes the rest easier to trust.
- **Open every entry differently.** Start with a first impression, a moment the reader knows, an everyday comparison or the one thing that sets it apart. Then read all the first sentences in a row. If they all say "X is a tool that...", rewrite them.
- **Show one job from start to finish.** Follow one request, order or prompt through the tool, so people can picture using it.
- **Give every drawback a consequence.** "Slack alerts start on Pro" becomes "Slack alerts start on Pro, so on Starter someone has to remember to log in."
- **Compare the entries with each other by name.** "It costs more than Otterly.ai, and you get unlimited seats for it" helps more than two separate descriptions.
- **Say early where our own product stops.** Name the job it doesn't do before you list the ones it does.
- **Explain each thing you judged by the headache it prevents.** "Ease of use" means little until you say what happens when a team gives up on a new tool.
- **Keep the parts the same and the prose different.** Every entry gets a picture, short pros and cons, a few short paragraphs and the price. The order never changes, so people can skim, and the writing does.
- **Go easy on jokes.** One light comparison every few entries is plenty, and it should explain something.

## How to code (Karpathy rules)

These four rules come from Andrej Karpathy's notes on where AI coding agents go wrong. They apply to every code change in this repo. When another rule in this file is more specific, follow that one.

### 1. Think before coding
- Read the code you're about to change, and the code that calls it, before you edit anything.
- If a request could mean more than one thing, say what you're assuming. If a wrong guess would be costly, ask first.
- If you see a simpler way to reach the goal, say so before you build the harder one.

### 2. Simplicity first
- Write the least code that solves the problem. Skip options, layers and "just in case" code that nobody asked for.
- If 200 lines could be 50, rewrite it, so the next person has less to read.

### 3. Surgical changes
- Touch only what the task needs. Don't reformat or rename nearby code, so the diff stays easy to review.
- Match the style the file already uses.
- Remove only the dead code your own change created. Mention other dead code in your summary instead of deleting it.

### 4. Goal-driven execution
- Turn each task into a check you can run. For a bug, write a test that fails first, then make it pass.
- For work with several steps, write a short plan with a check for each step.
- Before you say you're done, run the checks and report what passed and what didn't.
