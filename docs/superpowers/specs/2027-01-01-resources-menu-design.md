# Resources menu and pages

Approved January 1, 2027.

## Why

The product is new, so buyers look for signs that it's real and cared for, and new teams look for setup help. Today Blog sits alone in the header, the comparisons are only in the footer, and there are no docs, developer, changelog, about or contact pages.

## What we're adding

**Header:** Resources takes the place of Blog, with three groups and a strip along the bottom for one recent update.

| Learn | Company | Compare |
|---|---|---|
| Getting started | About | vs Intercom |
| Developers | Contact | vs Zendesk |
| What's new | Blog | |

**Pages:**

- **Getting started** (`/getting-started/`): from adding a website to testing answers, Draft mode and Auto, with links to posts that are already live.
- **Developers** (`/developers/`): a key, a first request, the chat on a site, webhooks and connecting an AI app. The full API reference is at `/developers/api/`.
- **What's new** (`/changelog/`): dated updates, written for customers.
- **About** (`/about/`): what MagpieReply does and why every reply gets checked.
- **Contact** (`/contact/`): live chat, email and demo requests.

All of them are in the footer and the sitemap too.

## Rules

- Every fact is checked against the code or a page that's already live.
- What's new uses the day the work landed on the main branch, and only work that's on the live server. Voice and billing stay out, because both depend on a server setting.
- About has no names, customer counts or history. Contact promises no reply times.
- No Careers or Partners links, because there's no program behind them.

## Approaches

1. **Build it in the website's own page builder (picked).** Same look, no new tools and nothing extra to run. The API reference comes from `swagger/swagger.json`, so there's one source for it.
2. **A docs platform on its own address.** Search and versions come built in, but it's another service to pay for and style, and five pages don't need it yet.
3. **Turn on the app's own API docs page.** That takes one line, but it loads its viewer from another company's server and lists endpoints this fork doesn't have.

## Left to the builder

Page layouts, wording and the order of the API groups.

## Monthly bill

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Servers (static pages in the site's existing container) | $0 more | $0 more |
| Paid services | $0 | $0 |
| Claude tokens | $0 | $0 |
| **Added** | **$0** | **$0** |
