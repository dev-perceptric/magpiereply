# Content imports: Stores and other syncs (design)

Approved by Vincent on 2026-12-18. Follows the "Later plans" list in `docs/superpowers/plans/2026-12-15-ai-agent-train.md`.

## Why

Teams moving to MagpieReply from Zendesk or Intercom already have their answers written down somewhere else. Stores already describe their products in Shopify. Importing that text lets Magpie answer well on day one, without the team copying pages by hand.

## Goals

- An "Import" card on AI Agent > Train > Content with five choices: Shopify, Zendesk, Intercom, Notion and Confluence.
- Each import becomes one row in the existing sources table, with the "Use for Magpie" switch, a page count, a status and an error message when it fails.
- Every import updates daily, the same way websites do now.
- Imported text goes only into Magpie's knowledge, next to websites, files, snippets and help center articles.

## Non-goals

- Copying imported articles into the team's MagpieReply help center.
- Writing anything back to Shopify, Zendesk, Intercom, Notion or Confluence.
- Importing tickets, conversations or customers.
- Other stores (WooCommerce, BigCommerce) and other doc tools (Google Docs, Help Scout).

## Anti-goals

- An import that silently stops updating. A failed daily update shows on the row, like a failed website read.
- Reading private pages the team did not pick (Notion, Confluence).
- Re-sending unchanged text to the brain, which pays Voyage again for it.

## How each import works

| Source | How the team connects | What is read | One document per |
|---|---|---|---|
| Shopify | The Shopify connection on the Data page (`agent/src/apps.ts`). If not connected, the card starts that sign-in. | Active products: title, description, product type, vendor, tags, price range, variants with stock status, product page URL | Product |
| Zendesk | Types the help center address (`name.zendesk.com` or its own domain). Public help centers only, read with Zendesk's Help Center API, no sign-in. | Published articles in the default language | Article |
| Intercom | Signs in to Intercom | Published help center articles | Article |
| Notion | Signs in to Notion, then picks pages (child pages come along) | Page text | Page |
| Confluence | Signs in to Atlassian, then picks spaces | Current pages in those spaces | Page |

Sign-ins reuse the existing OAuth flow, token storage and refresh in `agent/src/apps.ts`. Where a provider needs a developer app, its client id and secret come from the environment, like HubSpot and Shopify (`clientFromEnv`). Which providers offer self-registration and which need a developer app is for the plan to check on each provider's own docs.

## Rules

- New source kinds in `agent.knowledge_sources`: `shopify`, `zendesk`, `intercom`, `notion`, `confluence`. Pages go into `agent.knowledge_documents` as they do for websites.
- One import per kind per team. Notion and Confluence keep the list of picked pages or spaces on the source row, editable later.
- Limits: 500 products for Shopify, 500 articles or pages for every other import. Past the limit, the newest 500 by update time are kept and the row says "500 of 812 read".
- A page with less than 80 characters of text is skipped, as now.
- Daily update: the same schedule as websites (`websitesDueForRead`, read again after 20 hours) for teams whose agent is on.
- A lost sign-in (revoked or expired, refresh fails) marks the row failed with "Sign in to Notion again" and a button to reconnect. Pages already read stay in use until the team turns the row off or deletes it.
- Deleting the row deletes its documents. Disconnecting Shopify on the Data page does not delete the Shopify import; its next update fails with the reconnect message.
- The brain keeps a vector for any text it has seen before (`brain/magpie_brain/knowledge.py`), so a daily update only pays Voyage for new or edited text. Document ids follow the existing pattern with the kind as prefix (`shopify-<document id>`).
- Answers link to the source page (product page, article URL), as answers already link to websites.

## Cost

No new servers or paid services. Imported text is embedded once by Voyage (`voyage-3.5`, check price, about $0.06 per million tokens), then again only when it changes. Answers already pull a fixed number of passages per question, so Claude tokens per answer stay about the same.

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Server | $0 more | $0 more |
| Voyage embeddings, first import (about 500 documents of 500 tokens per team, check) | ~$1 once | ~$8 once |
| Voyage embeddings, daily changes (about 1% of a team's imported documents, 5 of 500, edited each day: about 75,000 tokens a team a month, check) | under $1 | ~$2 |
| Brain memory (the brain holds every team's vectors in memory; imports can grow a team to about 2,500 documents, an estimated 30 MB with their text: ~1.5 GB at Beta, ~15 GB at Growth, check) | $0 more if `magpie-brain`'s 1 GB limit is raised to about 2.5 GB on the shared server (check) | check: $0 more if the brain's KVM 8 (32 GB, `docs/hostinger.md`) holds it, otherwise a bigger server |
| Claude tokens | $0 more | $0 more |
| Developer apps (Shopify, Notion, Intercom, Atlassian) | $0 | $0 |

## Approaches

1. **Each import as a new source kind in the agent service (picked).** Builds on the website and file pipeline: same tables, same daily schedule, same sync to the brain, same sources table in the UI. Reuses the app sign-ins already built.
2. **Import into the MagpieReply help center, then let the existing help center sync carry it to Magpie.** Helps teams switch fully, but needs Rails article import, category mapping and image handling for each provider. Left out: Vincent chose Magpie's knowledge only.
3. **A paid sync service (for example a unified API vendor).** One integration covers many tools, but adds a monthly fee per connected account and another company holding customer tokens. Left out for cost.

## Left to the builder

- The exact Shopify, Zendesk, Intercom, Notion and Confluence API calls, paging and rate limits.
- Whether a provider's MCP server or its REST API is the better way to read pages, given the sign-in it offers.
- Turning each provider's HTML or block format into Markdown for the brain.
- Card and dialog layout on the Content page, following the existing Add content cards.
