---
version: 1
name: magpie-ai-agent
description: How the AI Agent area of the MagpieReply dashboard looks and behaves. A calm, Notion-like workspace with one green accent, a color per menu group, and quick visual feedback on every action.
based_on:
  - VoltAgent/awesome-design-md, notion/DESIGN.md (MIT): sober 8px and 12px geometry, flat cards with hairline borders, pastel property colors
  - VoltAgent/awesome-design-md, linear.app/DESIGN.md (MIT): one accent used sparingly, a surface ladder for hierarchy, an accent focus ring
colors:
  accent: n-teal-9
  accent-text: n-teal-11
  accent-tint: n-teal-3
  draft: n-amber-9
  trouble: n-ruby-9
  ink: n-slate-12
  ink-muted: n-slate-11
  ink-faint: n-slate-10
  surface: n-surface-1
  fill: n-alpha-1
  fill-strong: n-alpha-2
  hairline: n-weak
group-colors:
  top: n-teal
  train: n-teal
  test: n-amber
  deploy: n-iris
  analyze: n-violet
rounded:
  control: rounded-md
  card: rounded-lg
  pill: rounded-full
motion:
  hover: duration-150
  press: active:scale-[0.98]
  appear: animate-fade-in
  confirm: animate-pop-in
---

# AI Agent design

This file describes how the AI Agent area should look and feel, so anyone working on it, a person or an AI agent, keeps the pages consistent. It sits beside the code it covers. It uses the same green as the rest of MagpieReply, plus a color per menu group.

## Overview

The AI Agent area should feel like a quiet workspace, close to Notion. Pages are mostly white space and text, with soft gray fills where something needs a container. One green accent marks the thing you can act on. Each menu group has its own color, the way Notion colors database properties, so the icon tile beside a page title tells you which part of the agent you're in.

**Key characteristics:**

- One accent, green (`n-teal-9`), for primary buttons, switches that are on, focus rings and the current page's menu icon.
- A color per menu group: Train is teal, Test is amber, Deploy is iris and Analyze is violet.
- Flat surfaces. Use a soft fill (`bg-n-alpha-1`) or a thin divider (`border-n-weak`) before you reach for an outline or a shadow.
- Every action answers within a moment: a press effect, a "Saving…" then "Saved" beside the title, and a green "Published" line after publishing.

## Colors

Always use the Tailwind tokens from `tailwind.config.js`. Never add a hex value.

| Role        | Token       | Use                                                                      |
| ----------- | ----------- | ------------------------------------------------------------------------ |
| Accent      | `n-teal-9`  | Primary buttons (`color="teal"`), switches (`color="teal"`), focus rings |
| Accent text | `n-teal-11` | Icons on a tint, the Saved check, links that read as actions             |
| Accent tint | `n-teal-3`  | Icon tiles for Get started, Agent and Train pages                        |
| Draft       | `n-amber-9` | Changes that aren't published yet, and channels in draft mode            |
| Trouble     | `n-ruby-9`  | Failing tests, failed sources, a save that didn't go through             |
| Live        | `n-teal-9`  | A live channel, a published version                                      |

Here's why amber means "not published": green is kept for things that are live, so a team can scan the menu and see what still needs a publish.

## Typography

Text is Hanken Grotesk and titles are Commissioner. Use the existing type utilities, which pick the right one:

| Utility                      | Use                                                       |
| ---------------------------- | --------------------------------------------------------- |
| `text-heading-1`             | The page title, once per page                             |
| `text-body-main font-medium` | Section titles inside a page, list item titles            |
| `text-body-main`             | Body text, menu links, buttons                            |
| `text-label-small`           | Breadcrumbs, group names in the menu, status text, counts |

It helps to keep headings small and let spacing do the work. A section title at body size with medium weight reads well when there's room around it.

## Layout

- The menu is 15rem wide (`lg:w-60`) and can fold to an icon rail.
- Page content is capped at `max-w-3xl`, so lines stay easy to read. The page gets generous padding (`lg:px-14 lg:pt-10`), because room around the work makes it calmer to scan.
- Sections on a page sit `gap-8` apart.
- Every page ends with plain Back and Next links (`PageSteps.vue`) in menu order, so a team can walk through setup one page at a time.

## Shapes and depth

| Token          | Use                                                       |
| -------------- | --------------------------------------------------------- |
| `rounded-md`   | Inputs, menu links                                        |
| `rounded-lg`   | Banners, the publish bar, icon tiles, Back and Next cards |
| `rounded-full` | Buttons, status dots and count badges                     |

Depth comes from fills, not shadows. A row gets `hover:bg-n-alpha-1`, the current menu link gets `bg-n-alpha-2`, and dialogs keep the shadow their shared component already has.

## Components

### Page header (`AgentPageHeader.vue`)

The header has four parts:

- An icon tile in the page's group color. The icon comes from `constants/pageIcons.js`, so it always matches the menu.
- A breadcrumb with the group name. A subpage, such as one procedure, adds a link back to its list.
- The title.
- On the right, the save status and then the page's actions, with Preview last.

### Menu (`AgentNav.vue`)

- The page finder sits at the top. Typing narrows the menu, Enter opens the first match, Escape clears it, and `/` anywhere outside a field jumps to it.
- The current page's icon takes its group color.
- A folded group still shows an amber dot for unpublished changes or a red count for trouble, so nothing hides behind a fold.
- The menu order lives in `constants/navigation.js`. Change it there, and the menu, breadcrumbs and Back and Next links all follow.

### Publish (`PublishBar.vue`)

Publish lives in the sidebar, under the version chip, so it stays in the same place on every page and never pushes the work down. It's one full-width button with a line under it only when tests fail. On the icon rail it shrinks to an icon. After a publish, a small green line says everything is live for four seconds.

### Sections (`SectionTitle.vue`, `SectionBranch.vue`)

A page is a small tree. Each section title has a green icon in front, from `SectionTitle`, and the section's contents sit one level in under it inside `SectionBranch`, with a thin line running down from the icon. That way the title clearly sits above its rows, and you can see at a glance where one section ends and the next begins.

### Lists

Use rows split by thin dividers (`divide-y divide-n-weak`) instead of boxed cards. Give each row a hover fill, and make the row itself the way to open it, so people click what they're reading.

A row ends with its switch and a `⋯` menu (`ActionMenu.vue`) holding Edit and Delete, plus Move up and Move down where order matters, such as escalation rules. A row with one visible control reads much quieter than a row of buttons.

- Search shows only once a list has 8 or more items. Shorter lists are easy to scan by eye.
- The "3 of 50" count shows only near the limit, when it actually matters.
- When a list is grouped, such as policies by category, show only the groups that have items, and add new items from one "New" dropdown that asks which group.

### Buttons

- Primary: `color="teal"`, solid. Use one per area of the page.
- Secondary: `variant="ghost" color="slate"`, often with an icon, such as "+ New".
- Row menu: `ActionMenu` with the ellipsis icon and an `aria-label` like "More for Refund ask".
- Destructive: `variant="ghost" color="ruby"`.

## Feedback

Every action should answer within a moment, so people never wonder whether a click worked.

| Moment               | Feedback                                                                              |
| -------------------- | ------------------------------------------------------------------------------------- |
| Hover                | Fill changes in 150ms                                                                 |
| Press                | Links and steps shrink a little (`active:scale-[0.98]`)                               |
| Page change          | The page fades in (`animate-fade-in`)                                                 |
| Saving a Train page  | "Saving…" with a spinner beside the title, then a green "Saved", or a red "Not saved" |
| Publishing           | A toast, then the bar turns green with a check that pops in                           |
| Opening a menu group | The links fade in                                                                     |

## Do's and don'ts

### Do

- Use `color="teal"` on Buttons and Switches in this area. Both default to blue.
- Take page icons from `constants/pageIcons.js` and the menu order from `constants/navigation.js`.
- Give every icon `aria-hidden="true"` and every status a readable label.
- Keep motion short (150 to 300ms) and only on things that changed.
- Edit in place. `InlineEditor` opens right where the row was, or at the top of the list for a new item, so people never lose their spot behind a side panel or a dialog.
- Label every editor field with `FieldLabel`: an icon, the name, and an info dot whose tooltip holds the explanation. That way the form stays short, and the help is one hover away.
- Use `MenuSelect` for every dropdown, so the list matches our menus instead of the browser's own.
- Show lists of items people measure (policies, tools) in `ItemTable`, with Used, Solved and Handed off columns, the way Fin does. Show every category even when it's empty, each with its own "+ New" under its table, so people always know where a new item goes.
- Show apps with `AppLogo`, the real brand mark, so nobody has to read a word to recognize Stripe or Notion.
- Add `text-pretty` to body text and `text-balance` to centered text, so no line ends with one lonely word.
- Use `EmptyStateLayout` with `tone="teal"` for an empty page, the same screen the rest of the app uses.
- Center the "+ New" button under an empty state's message, so the next step is the first thing people see.

### Don't

- Don't print hints under fields. Put them in the `FieldLabel` tooltip. Errors and counts stay visible.
- Don't add explainer text. Skip intro banners, paragraphs under page titles and descriptions under section headings. The title, the icon and the empty state already say what a page is for, so extra words only push the work down the page.
  The long version lives in two places that people open on purpose: the Guide button in the page header (`PageGuide.vue`, words in `AI_AGENT.PAGE_GUIDES`) and the Train with ChatGPT or Claude page. A new page needs an entry in `constants/pageGuides.js`.
- Don't add outlines around banners, groups or tables. Tables are open grids like Notion: a line above and below, thin row and column lines, no header fill, and a light icon in front of each header label. Add tiles are the one place with a soft outline.
- Don't use green for anything that isn't live or actionable. Draft is amber.
- Don't add a new hex color or custom CSS. Tailwind tokens cover everything here.
- Don't stack more than one primary button in the same area.
- Don't put Edit and Delete buttons on rows. Use the row menu.
- Don't write a section title as bare words. Use `SectionTitle` with an icon.
- Don't use an icon alone to carry meaning inside a row. Say it in words, such as "High priority · 1 observation", because nobody should have to guess what a symbol means. Icons are for page names, section labels and menu items, where the text sits right beside them.
- Don't show empty stats. A row gets its "Used · Solved · Handed off" line only once it has been used.
- Don't leave a big empty input on the page. Fold it behind a "+ New" button and open it when someone asks.

## Checking a change

Run the AI Agent specs and lint before you push:

```bash
pnpm test app/javascript/dashboard/routes/dashboard/aiAgent
```

```bash
pnpm exec eslint app/javascript/dashboard/routes/dashboard/aiAgent
```
