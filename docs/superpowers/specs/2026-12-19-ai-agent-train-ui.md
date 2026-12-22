# AI Agent Tab: Screen-by-Screen UI Spec (Fin parity)

What every screen of Fin's AI Agent admin looks like in December 2026, and what MagpieReply's matching screen should show. It covers layout, labels, icons, pills, empty states and defaults. The build order is in `docs/superpowers/plans/2026-12-19-ai-agent-train-depth.md`.

**Where the Fin facts come from:** Intercom help-article screenshots, saasframe.io captures of the live app, and help text. Facts tagged **[seen]** came from a screenshot. Untagged Fin facts come from help text. **[guess]** means nobody has seen it. MagpieReply's current screens were read from `app/javascript/dashboard/routes/dashboard/aiAgent/` at commit `2a6bf9d`.

**Icons:** every MagpieReply icon below is a Lucide class name. All of them were checked against `@iconify-json/lucide` 1.2.82, the version pinned in `package.json`. Write icons the way the tab already does: `<span class="i-lucide-… size-4" aria-hidden="true" />`, or the `icon` prop on `components-next/button/Button.vue`.

**Colors:** use Tailwind tokens only. Fin's orange accent becomes MagpieReply blue (`n-brand`). Fin's green "Enabled"/"Live" pill becomes `n-teal`. Grey stays `n-slate`. Fin's coloured step tiles map to `n-violet` (logic), `n-blue` (data), `n-amber` (update), `n-teal` (content and connectors), `n-ruby` (routing and ending).

---

## 1. Shell: sidebar, page header, Preview panel

### 1.1 Sidebar

**Fin [seen]:**
- **Title:** "Fin AI Agent".
- **Selectors:**
  - A role selector: "Service" with an orange lifebuoy tile.
  - A version selector: "Fin Main" with a green "• Live" pill and ▾. This is the release switcher.
- **Items:**
  - Get started (black "?" circle, or a green progress ring in the newer app).
  - Operator (cloche icon).
  - **Train** (book icon, chevron) with indented children under a thin guide line: Content, Data, Guidance, Attributes, Escalation (grey "New" badge), Procedures, Skills, Goals.
  - **Test** (flask): Batch Test, Evals.
  - **Deploy** (rocket): Chat, Email, Voice. Each has a status dot: yellow means not live, green with a halo means live.
  - **Analyze** (bar chart): Performance, Topics, Monitors [guess from text].
  - Settings (gear ↗), Changelog (history).
- **Active item:** white pill with a 2px orange left bar.
- **Bottom:** a "Continue setup 0/5" card with an orange border. It shows "Next: …" and a white "Continue" pill.

**MagpieReply today:** a flat list with one icon on every item (`AgentNav.vue:18-97`). It has group labels Train, Test, Deploy and Analyze, but no collapsible groups. There is no version switcher and no setup card.

**MagpieReply target:**

| Item | Icon | Children / notes |
|---|---|---|
| Header | — | "Magpie" title. Under it, a version chip: `i-lucide-git-branch` + "Live" (teal dot) when published, or "Draft · 3 changes" (blue dot) when there are unpublished edits. Clicking it opens Releases (§10). |
| Get started | `i-lucide-circle-play` | Replaces Overview as the first page until setup is done. Overview then becomes Analyze › Overview. |
| **Train** | `i-lucide-book-open` | Collapsible. Children have no icons (Fin style): Content, Data, Guidance, Attributes, Escalation, Procedures, Skills (blue "Beta" badge once built). |
| **Test** | `i-lucide-flask-conical` | Question sets, Replay, Simulations (once built). |
| **Deploy** | `i-lucide-rocket` | One child for each channel type the account has (Chat, Email, WhatsApp…), each with a status dot: `bg-n-teal-9` live, `bg-n-amber-9` draft, `bg-n-slate-7` off. Replaces the single Channels page. |
| **Analyze** | `i-lucide-chart-no-axes-column` | Overview, Performance, Traces. |
| Settings | `i-lucide-settings` | Usage cap and kill switch (from `AI_AGENT_SETTINGS`). |

- **Active child:** `bg-n-alpha-2` plus a 2px `n-brand` start border (`border-s-2`).
- **Badges** stay as they are: the red count pill for failures and the blue dot for unpublished changes.
- **Setup card**, pinned to the bottom of the sidebar:
  - "Continue setup" with a counter "2/5".
  - "Next: {step}".
  - Button: "Continue".
  - Steps:
    1. Add content
    2. Set tone (Guidance basics)
    3. Try Magpie in Preview
    4. Turn Magpie on for a channel
    5. Install the widget
  - The card hides itself at 5/5.

### 1.2 Page header

**Fin [seen]:**
- A sidebar-collapse button (a square with a left bar), then the page title, sometimes with a "Beta" pill.
- Right side:
  - "Operator"
  - "Learn ▾" with a book icon and links to help articles
  - "Preview"
  - The primary black pill (e.g. "+ New")
- Training pages can show a dismissible hero banner above the page card. It has a video thumbnail, a serif headline, body text and a round × button.

**MagpieReply target:** a shared `AgentPageHeader.vue`.
- A collapse button `i-lucide-panel-left`, the title, and an optional `Label` "Beta".
- Right side:
  - "Learn" (`i-lucide-book-open`, a DropdownMenu of doc links)
  - "Preview" (`i-lucide-message-square-text`; it toggles the Try panel)
  - The page's primary button, a solid blue `Button` (Fin's black pill becomes our blue primary).
- An optional dismissible intro banner per page, with the dismissal kept in `localStorage`, `magpie-intro-{page}`. No video for now.

### 1.3 Preview panel (Fin's right-hand "Preview")

**Fin [seen]:**
- **Header:** "Preview" with gear (language), envelope (email preview), ↺ reset, ×.
- **Channel switch:** a segmented Chat / Email / Voice control.
- **"Testing as":** an ID-card icon with "Preview user ▾". The menu holds Preview user, "User or lead ›" and "Audience ›".
- **Tabs:** "Customer view" | "Event log". The event log shows lines like "Fin detected Issue Type as Billing Inquiry · 2m".
- **Empty state:** a centred logo, the serif heading "Start a preview chat", the text "Fin answers using your content. Add some, then preview how Fin answers here.", and a black "Add content" button. With content it shows "Ask Fin a question your customers might ask, to preview its response." and "Note: You won't be charged for preview conversations."
- **Composer:** "Ask a question…" with attach, emoji, GIF and mic buttons, and a round ↑ send button.

**MagpieReply today (`TryPanel.vue`):** "Try Magpie", Start over, ×, a "Testing as" contact picker, "Chat as" radios (signed-in / new visitor), a checkbox "Include my unpublished changes", and "What Magpie did" details inside each answer.

**MagpieReply target:**
- **Rename** the panel to **Preview**.
- **Header:** `i-lucide-rotate-ccw` (start over) and `i-lucide-x`.
- **Channel switch:** a segmented Chat (`i-lucide-message-circle`) / Email (`i-lucide-mail`) control. Email makes Magpie answer in email format. Skip Voice.
- **"Testing as":** `i-lucide-id-card` with a select:
  - Preview visitor (default)
  - Signed-in customer… (email field)
  - A real contact… (the existing ContactPicker)
  - An audience…
- **Tabs:** "Customer view" | "What Magpie did". The second tab moves the step details out of the bubbles into a timeline. Each line has an icon and a time:
  - `i-lucide-tags` "Set Issue type to Billing"
  - `i-lucide-book-open` "Used 3 sources"
  - `i-lucide-arrow-up-right` "Rule 'VIP' matched"
  - `i-lucide-user` "Would hand to Billing team"
- **Keep** "Include my unpublished changes". It becomes "Preview: Draft ▾ / Live" once releases exist.
- **Empty state:** with no content, show the Magpie logo, the heading "Start a preview chat", the text "Magpie answers from your content. Add some, then try it here." and the button "Add content". With content, show "Ask a question your customers might ask." and "Nothing you try here reaches a customer."
- **Composer:** "Ask like a customer would", send `i-lucide-send-horizontal`.

### 1.4 Shared editor pattern (Fin uses it for guidance, procedures, skills and connectors)

**Fin [seen]:**
- **Drawer or full-page editor header:** editable title (dashed underline), status pill, history icon, ⋯, then a **split button**.
  - The split button reads "Publish" (green), "Publish changes", "Unpublish", or "Save to Fin Main".
  - Its ▾ menu has two sections:
    - "Save to main": ✔ Publish ("…will be published and enabled for Fin to use") and eye-slash "Save as unpublished".
    - "Save to release": a list of releases, then "+ New release draft".
- **Unsaved banner:** grey, pencil icon, "You are viewing unsaved changes made to this {item}", and "Discard changes".
- **Pill row:**
  - "● Fin availability: Enabled ▾" (popover with a toggle)
  - "Everyone ▾" (audiences, plus "↗ Manage audiences")
  - "All channels ▾"
  - "Any time ▾" (During / Outside office hours)
- **Footer stats:** "Used 0 · Resolved -- · Routed --".

**MagpieReply target:** build this once as shared components. Guidance, escalation guidance, procedures and skills all use them.
- `ItemEditorHeader.vue`:
  - Title input with a dashed underline.
  - A `Label` for status: teal "Live", amber "Changed", blue "Not published", slate "Off".
  - `i-lucide-history` (version history).
  - `i-lucide-ellipsis` menu (Duplicate, Delete).
  - **Split button "Publish" ▾**. Its menu has `i-lucide-circle-check` "Publish: Magpie starts using it now", `i-lucide-eye-off` "Save as draft: saved, Magpie ignores it", and later the "Add to release" section.
- `UnsavedBar.vue`: `i-lucide-pencil-line`, "You're looking at unsaved changes.", "Discard changes".
- `ScopePills.vue`:
  - `i-lucide-circle-dot` "Magpie: On ▾" (popover with a Switch).
  - `i-lucide-users` "Everyone ▾": Everyone / Signed-in customers / Visitors / saved audiences, with `i-lucide-external-link` "Manage audiences".
  - `i-lucide-message-square` "All channels ▾": Chat / Email / WhatsApp / Social / All.
  - `i-lucide-clock` "Any time ▾": Any time / During business hours / Outside business hours, read from the inbox's existing working hours.
- `ItemStats.vue`: "Used {n} · Solved {pct} · Handed off {pct}", with "--" when there is no data. Clicking a stat opens the Conversations list with a filter.

---

## 2. Get started

**Fin [seen]:**
- An orange tile and the serif H1 "Fin provides instant support to customers."
- Buttons: black "✦ Let AI set up Fin" and grey "Manual setup guide".
- "Select your industry" pills: Overall / Software / Gaming / Ecommerce / Financial.
- An "AUTOMATION OPPORTUNITY" bar: "Fin can automate up to 89%…".
- "WHERE TO START" columns.

**MagpieReply target (new page `GetStarted.vue`):**
- H1 "Magpie answers your customers for you." with the subtitle "Teach it from your content, check it in Preview, then turn it on for a channel."
- A checklist of the 5 setup steps (§1.1). Each row has a status icon (`i-lucide-circle-check` teal when done, `i-lucide-circle` slate when not), a title, one line of help, and a button that goes to the page.
- Skip the industry benchmark bar: there are no benchmarks to show yet.

### AI drafting

You don't have to fill in Train by hand. Magpie can write a first version for you, and you decide what stays.

There are four ways to ask for a draft:

- **Build my agent** (Get started) drafts the whole setup in one go. It reads your website, files and help center. You can also let it read up to 150 recent conversations your team answered, which helps it pick up how you talk to customers.
- **Draft with AI** (the Train pages) drafts one page, so it's handy when only one part needs work.
- **Ask AI** (⌘K on any AI Agent page) takes a change in your own words, for example "Offer a refund before an exchange."
- **Fix this** (on a turn in Sessions) opens Ask AI with that turn attached, so Magpie can see what went wrong.

You can also connect Claude or another AI app with a key from the Agent page. It can read your setup and suggest changes, and those wait for you in the same place.

**Where drafts go.** Every suggestion lands on the review page (`ai_agent_review`) with the reason and the source it came from. You keep, edit or drop each one. Keeping a change puts it in your draft, and customers only see it after a person presses Publish.

**While you wait.** Ask AI and Draft with AI run in the background, and the page checks for the result, so a slow draft never blocks the rest of your work. If you leave, the draft will be waiting on Get started when you come back.

**What Magpie reads.** Emails, phone numbers, and card, bank and ID numbers are hidden in conversations before the AI model sees them. Names and places stay, because answers often need them. Reading past conversations starts off, so it only happens when you turn it on.

The full plan, with limits and costs, is `docs/superpowers/plans/2026-12-20-ai-agent-builder.md`.

---

## 3. Train › Content

The Content tab is covered in Phase 1–3 of the plan. Screen details:

**Fin [seen in Vincent's screenshots]:**
- **Header:** title "Content", plus "Operator", gear, "Learn ▾" and black "+ New content".
- **Filters:** "Search…" and "Audience ▾" (person icon), plus "+ Filters".
- **"Add content" cards:**
  - Website sync (globe)
  - Stores (cart)
  - "Other syncs and imports" (⋯)
  - A fourth card with a sparkle icon and ↗ [guess: AI content suggestions]
- **"Content sources" table:** columns Title ⇕ | Source ⇕ | Status | Fin. A row reads "Articles · Snippets, public, internal, docs | Intercom | ● 0 Live · 2 to review [New]".
- **Stores modal:** "Connect a store" with two cards: Shopify (Shopify bag icon) and Other platform (cart icon).
- **Other sources modal:** "Add content from another source", a 3-column grid of bordered cards, each with a brand logo and a label. Upload a document, From Zendesk, From Guru, From Notion, From Confluence, From Salesforce, From Box, Document360, From Freshdesk, From Amazon S3, From a custom API, From Slack canvases, From GitHub.
- **Website wizard:** a side sheet "Sync website" with "Learn more" and ×, and tabs Connect / Pages / Target / Review. Done tabs show a green ✔. The active tab has an orange underline.
  - Connect shows an illustration of the page tree, then "Main website link" with the hint "The top-level URL to your Help Center or docs. This page and all the sub-pages will be synced. See tips.".
  - The footer has Previous / Next, and "Sync website" on Review.

**MagpieReply target:**
- **Header:** "Content", "Learn", "Preview", and a primary **"+ New content ▾"** menu:
  - `i-lucide-text-quote` Snippet
  - `i-lucide-file-up` Upload a file
  - `i-lucide-globe` Sync a website
- **Toolbar:** "Search content" and `i-lucide-users` "Audience ▾".
- **Add content cards** (4 across, Fin's layout):

  | Card | Icon | Opens |
  |---|---|---|
  | Website sync | `i-lucide-globe` | The 4-step wizard |
  | Stores | `i-lucide-shopping-cart` | "Connect a store": Shopify (`i-logos-shopify`) / Other platform (`i-lucide-shopping-cart`) |
  | Other syncs and imports | `i-lucide-ellipsis` | "Add content from another source" grid |
  | Suggestions | `i-lucide-sparkles` + `i-lucide-arrow-up-right` | Recommendations from solved chats (Phase 2) |

- **"Add content from another source" grid:** `Dialog` `width="4xl"`, 3 columns. Each card shows a brand logo through `components-next/icon/Logo.vue` or `i-logos-*`, with a Lucide icon as the fallback.
  - Upload a document (`i-lucide-cloud-upload`)
  - From Zendesk (`i-logos-zendesk-icon`)
  - From Intercom (`i-logos-intercom-icon`)
  - From Notion (`i-logos-notion-icon`)
  - From Confluence (`i-logos-confluence`)
  - From Freshdesk
  - From Document360
  - From Guru
  - From Google Drive (`i-logos-google-drive`)
  - From GitHub (`i-logos-github-icon`)
  - From a custom API (`i-lucide-code-xml`)
  - Cards for imports that aren't built yet are left out.
- **Content sources table:**
  - Columns: Title ⇕ | Source ⇕ | Status | Magpie | ⋯.
  - Status shows a dot with "{n} Live · {n} to review", plus a blue "New" `Label` while the source is less than 7 days old.
  - The Magpie column shows the on/off switch.
- **Website wizard:** a `SidePanel` `width="2xl"` with a `TabBar` (Connect / Pages / Target / Review).
  - Each done tab shows `i-lucide-circle-check` in `text-n-teal-9`.
  - Footer: Previous / Next, and "Sync website" on Review.
  - Connect has a small illustration of a browser bar with three indented sub-page rows (`i-lucide-corner-down-right` + "/help/faq"…), built in Tailwind with no image file.
  - Pages, Target and Review follow the plan's Phase 1.
- **Page tree:** a `Checkbox` with `indeterminate`, a `i-lucide-chevron-right`/`i-lucide-chevron-down` toggle in a round button, and a page count in slate text.

---

## 4. Train › Data

### 4.1 "Customer data" tab (Fin: "Data attributes")

**Fin [seen]:**
- **Title:** "Data" with a blue "Beta" pill. Right side: "Learn" and "Preview".
- **Tabs:** "Data attributes" | "Data connectors".
- **Intro banner:** a video, the headline "Give Fin context about your customers", body text, and ×.
- **Toolbar:** "Search attributes…", "+ Add Filter", and a column picker.
- **Count:** "29 attributes".
- **Table columns:**
  - Name: bold name over a grey description
  - Fin status: "Enabled" green / "Disabled" grey / "Test"
  - Object type: person icon "People", building icon "Company"
  - Format: "Aa Text", calendar "Date", "123 Number", toggle "True or false", list
  - Coverage: % of customers with a value
  - Referenced: conversations in the last 28 days
  - Audience: "Everyone"
- **Defaults:** name, email, city, country and browser locale start Enabled. A description is required before an attribute can be turned on.
- **Click a row:** a right drawer opens.
  - **Header:** name + status pill, ⋯, Save, then "⊗ Disable" / "Test" (flask) / "▶ Enable" (green).
  - **Accordions:**
    - **T Description**
    - **{·} Details:** name, object type, format, coverage, referenced
    - **</> Data transformation:** a "Mapping | Code" segment and "+ Add transformation"
    - **Audience:** "Everyone ▾"
    - **Other guidance:** a "Keep this value private" checkbox (Beta) and "How Fin should use this attribute"

**MagpieReply today:** a two-column table of Name and "Use for Magpie" with a "Custom" badge, plus "{n} of 30 in use" and the "What Magpie sees" preview.

**MagpieReply target:**
- **Intro banner:** "Give Magpie context about your customers" with the body "Magpie reads these at the start of every chat, so answers fit the person from the first message."
- **Toolbar:** "Search fields" and "+ Filter" (Status, Type, Format).
- **Count line:** "{n} fields · {on} on".
- **Columns:**
  - Name (with description)
  - Magpie status: teal "On" / amber "Test" / slate "Off". "Test" means only Preview sees it.
  - Type: `i-lucide-user` "Customer" / `i-lucide-building-2` "Company". Company fields come from Chatwoot companies.
  - Format: `i-lucide-type` Text, `i-lucide-calendar` Date, `i-lucide-hash` Number, `i-lucide-toggle-left` Yes/no, `i-lucide-list` List.
  - Coverage: % of contacts in the last 30 days with a value, from a nightly count.
  - Used: chats in the last 28 days where Magpie used it.
  - Audience.
- **Field drawer:** a `SidePanel` `width="lg"`.
  - Header buttons: `i-lucide-circle-x` "Turn off" / `i-lucide-flask-conical` "Test" / `i-lucide-circle-play` "Turn on".
  - Accordions:
    - `i-lucide-type` Description. Required before the field can be turned on.
    - `i-lucide-braces` Details.
    - `i-lucide-code` Value mapping: Mapping only, e.g. `pro_m` → "Pro, monthly". No code transforms.
    - `i-lucide-users` Audience.
    - `i-lucide-compass` "Other guidance": a checkbox "Use this, but never tell the customer" and "How Magpie should use this".
- **Preview:** the existing "What Magpie sees" moves into the Preview panel, in its "What Magpie did" tab under "Customer data". The page header gets a "Preview" button.

### 4.2 "Data connectors" tab

**Fin [seen]:**
- **List:** "Data connectors" with "Learn ▾" and black "+ New".
- **Filters:** Status, Audience, Health.
- **Columns:** Name | Status (Live / Draft) | Success rate | Health ("Healthy" green) | Security ("Needs attention" yellow) | Used by (chips "≡ Procedure: 1") | Fin (Enabled / Disabled).
- **"+ New" menu:** "+ Create from scratch", then "Templates" with app logos (Stripe "Get subscription info", "Get charges"…).
- **Editor:**
  - Header: editable name, status, history, ⋯, Save, "▶ Set live", "Fin preview", ×.
  - Numbered tabs: **1 API · 2 Data · 3 Fin · 4 Security**.
  - **Data input modal:** Format "Aa Text ▾", Name, Description, Fallback value, and Data source. Data source options: "Let Fin collect" ("Fin will decide if it needs to ask the customer"), "Select data attribute ›", or "Aa Custom value".
  - **Data tab:** "Restrict and shape the data", a "Table | Python" segment, "5/5 selected", a field table (checkbox, Name, Format, Test response, Edits), and "+ New object mapping".
  - **Fin tab:** "How should Fin use this connector?", a "Directly" toggle (on), Audience, and a Prompt field with "✦ Optimize".
  - **Security tab:** a "Customer authentication" toggle, and "Security check: All clear" with a green check list.

**MagpieReply today:** an "Apps" list of Stripe, Linear, HubSpot and Shopify with Connected / Not connected labels and Connect / Disconnect. No logos.

**MagpieReply target:**
- **List:**
  - Header "Data connectors" and "+ New connector ▾". The menu offers `i-lucide-plus` "Build your own", then "Apps" with logos: Stripe `i-logos-stripe`, Shopify `i-logos-shopify`, Linear `i-logos-linear-icon`, HubSpot `i-logos-hubspot`.
  - Columns: Name (app logo or `i-lucide-cable`) | Status (teal "Live" / slate "Draft") | Success rate | Health (teal "Healthy" / amber "Slow" / ruby "Failing") | Used by (chips `i-lucide-list-checks` "Procedure: 2") | Magpie (On / Off).
- **Editor:** a full page with a numbered `TabBar` (1 API, 2 Data, 3 Magpie, 4 Security), following Phase 5 of the plan.
  - Data source options: `i-lucide-sparkles` "Magpie asks the customer", `i-lucide-braces` "A customer field", `i-lucide-type` "A fixed value".
  - The Data tab offers a Table only (no Python).
  - The Security tab:
    - `i-lucide-shield-check` "Security check: All clear".
    - Teal bullets: "Only runs for verified customers" and "No card numbers or passwords collected".
    - When a check fails, an amber `i-lucide-shield-alert` with the reason.

---

## 5. Train › Guidance

**Fin [seen]:**
- **Title:** "Guidance". Top: a "Basics" card that collapses, with the summary "Friendly tone, Standard length".
- **Toolbar:** "Search guidance by title or content" and "+ Filter".
- **Category accordions,** each with a round black icon, a title, a grey description and a caret:
  - Communication style (smiling bubble): "Create customized guidance on the vocabulary and terms Fin should use."
  - Context and clarification ("?")
  - Content and sources (book)
  - Spam (flag)
  - Other (list)
- **Each category's table:** Name (title over a grey one-line preview) | Availability ("Enabled" green) | Used | Resolved | Routed | Releases. "+ New" sits below the table.
- **Empty text:** "No guidelines yet. Click New to create one."
- **Editor drawer (§1.4):**
  - The pill row: availability / audience / channels / office hours.
  - The text body, with buttons "✨ Optimize" (writing check) and "<·> Insert attribute" (`{First name}`).
  - In Content and sources, "@" inserts a content chip. Publish stays off until at least one chip is in place.
  - Footer stats.
  - Limits: 100 live items, 2,500 characters each. Order is priority.

**MagpieReply today:**
- Basics shows inline segmented buttons for Name, Tone and Length.
- Five category sections, each with a "New" button.
- Rows show title, first line, Switch, Edit and Delete.
- A "{used} of {max} characters used" line. The editor is a Dialog.

**MagpieReply target:**
- **Basics** collapses to one card: `i-lucide-sliders-horizontal` "Basics", with the summary "{Name} · Warm tone · Standard length" and a chevron. Expanded, it shows today's controls.
- **Search:** "Search guidance" plus a "+ Filter" for Status, Audience and Channel.
- **Category headers:** a round icon on a `bg-n-slate-12` circle, in white:

  | Category | Icon |
  |---|---|
  | Communication style | `i-lucide-message-circle` |
  | Context and clarification | `i-lucide-circle-help` |
  | Content and sources | `i-lucide-book-open` |
  | Spam | `i-lucide-flag` |
  | Other | `i-lucide-list` |

- **Table columns:**
  - `i-lucide-grip-vertical` drag handle
  - Name (title over a slate one-line preview)
  - Status: teal "On" / slate "Off" / amber "Changed"
  - Audience and channels (small pills, shown only when not "Everyone, all channels")
  - Used
  - Solved
  - Handed off
- **Empty row:** "No guidelines yet. Click New to add one."
- **Editor:** a `SidePanel` `width="xl"` using §1.4.
  - Body buttons: `i-lucide-sparkles` "Check writing" and `i-lucide-braces` "Insert field".
  - "Check writing" opens a panel listing problems by type (Unclear, Repeats, Conflicts with "…", Magpie can't do this). Each problem has "Use rewrite".
  - In Content and sources, "@" opens a picker of sources and snippets that inserts a chip (`i-lucide-book-open` + title).

---

## 5a. Policies, Observations, Saved replies and Glossary

These four pages extend the Guidance page above. The full design and the build steps are in `docs/superpowers/plans/2026-12-20-ai-agent-rules.md`, and the Parlant background is in `docs/research/2026-12-20-parlant-feature-map.md`.

**Policies.** Guidance is now called "Policies" on screen. The section key and the route stay `guidance`. A policy gains a "When" line, a weight, a priority, labels, links to other policies, and the observations and saved replies it uses. Policies you saved before this change keep working, and the missing fields fill in with defaults when they load.

**Observations.** A short note on what the customer is doing, such as "customer is angry". Policies and saved replies can point to one.

**Saved replies.** Fixed wording Magpie can use word for word. A saved reply can't contain `{{` or `{%`.

**Glossary.** Terms your team uses, with a meaning and optional synonyms, so Magpie reads your shop talk the way you do.

All four publish together with the rest of Train, and only enabled items reach the brain.

---

## 5b. Agent and Tools

The build steps for these two pages are in `docs/superpowers/plans/2026-12-20-ai-agent-tools.md`.

**Agent.** A new page at `/ai-agent/agent`, right after Get started. It has four cards, so you can find each setting by what it does:
- **Instructions:** name, tone and length (these moved here from Policies), plus the persona and the company summary.
- **Behavior:** effort and Max steps.
- **Safety:** moderation, message review and tool review.
- **Models:** a read-only list of the models Magpie uses, so you can see what runs your replies.

Only some of these settings change replies today, because MagpieReply still answers on the Magpie engine by default. On that engine, the name, tone, length, persona, company summary and Max steps all take effect.

Max steps works on both engines. The Magpie engine already uses it, and its last step always writes the answer, so even a low limit ends with a real reply for the customer. Parlant reads the same setting once it becomes the default.

The other settings are saved and published with the rest of Train, and they start to work when the Parlant engine becomes the default:
- Effort
- Moderation
- Message review
- Tool review

**Tools.** A new page at `/ai-agent/tools`, in Train right after Glossary. Each tool has a "Moves money or changes data" switch. A tool with the switch on gets a second check before it runs. Refunds start with the switch on. Hand-off to a person can never have it, so a customer can always reach someone.

A policy also gains two switches, "Raise effort" and "Check tools twice". These settings wait for the Parlant engine, along with the consequential tools list:
- Raise effort
- Check tools twice
- Consequential tools

Priority on a policy applies to the Magpie engine only.

---

## 6. Train › Attributes

**Fin [seen]:**
- **Title:** "Attributes". Right side: "Share feedback", book, list and paintbrush icon buttons, and black "+ New".
- **Table:** Attribute | Status | Conversations | Resolved | Routed.
  - Each row has an expand chevron and a grey chip with the value count.
  - An expanded row shows "↳ value" rows, each with its own numbers, on a grey background.
- **Drawer:**
  - Header: "New attribute" with a grey "Disabled" pill; buttons "Best Practices", "▶ Enable" (green), Save, ×.
  - Tabs: **General · Values (n) · Conditions (n)**.
    - General: Name and Description ("255 characters remaining"), plus "Detect on close".
    - Conditions: rows of "If attribute is detected as… [Pricing ▾] · Fin will also detect… [Urgency ▾] · Using values… [All values ▾] · trash", and "+ Add condition".
- **Preview panel:** an "Event log" tab showing "Fin detected Issue Type as Billing Inquiry".

**MagpieReply today:**
- Cards in a "Your attributes" grid, each with a purpose pill, value chips, Switch, Edit and Delete.
- A "Start from a template" grid.
- The editor is a Dialog with Name, Key, Purpose, Description and Values.

**MagpieReply target:**
- **Header:** "Attributes", "Learn", "Preview" and "+ New attribute ▾". The menu has `i-lucide-plus` "From scratch", then the six templates with their icons:

  | Template | Icon |
  |---|---|
  | Sentiment | `i-lucide-smile` |
  | Issue type | `i-lucide-tag` |
  | Urgency | `i-lucide-timer` |
  | Spam | `i-lucide-flag` |
  | Product area | `i-lucide-layout-dashboard` |
  | Complexity | `i-lucide-sliders-horizontal` |

- **Table** (replaces the cards):
  - `i-lucide-chevron-right` expand
  - Name with a slate count chip
  - Purpose pill
  - Status (teal On / slate Off)
  - Chats
  - Solved
  - Handed off
- **Expanded rows:** `i-lucide-corner-down-right` value rows with their own counts.
- **Empty state:** `i-lucide-tags`, the text "Let Magpie sort chats so you can route, escalate and report.", and a template grid below.
- **Drawer:** a `SidePanel` `width="xl"`.
  - Header: "Best practices" link, `i-lucide-circle-play` "Turn on" / `i-lucide-pause` "Pause", Save.
  - TabBar: **General · Values (n) · Conditions (n)**.
    - General: Name, Description, Purpose, and "When to detect": Every message / When handed off / When closed.
    - Values: name and description rows, with a "Paste a list" button.
    - Conditions: three Selects per row and `i-lucide-trash-2`.
  - A "Try a message" box at the bottom: type a sample message and see the detected value.

---

## 7. Train › Escalation

**Fin [seen]:**
- **Title:** "Escalation". Two collapsible sections:
  - **Rules:** `<·>` icon. "Use **attributes** and other customer data to deterministically define escalation conditions."
  - **Escalation Guidance:** navigation-arrow icon. "Fine-tune Fin's escalation behavior in specific scenarios that aren't captured by Escalation Rules."
- **Collapsed rule card:** title, then pills [Enabled] [Hand over] [Enterprise plan on Chat, Email], and the stats line "Used: 0 • Resolved: -- • Escalated: --".
- **Expanded rule card:**
  - **When:** chips "👤 Audience is Everyone", "▣ Channel is Chat, Email", and "+ Add Filter". The filter menu lists User 523 › / Company 28 › / Conversation 130 › / AI Agent 14 › / Channels / Ticket.
  - A condition shows as a segmented chip "⇄ Topic | is | Pricing | ×".
  - **Fin will:** a segmented control "Ask for input [Beta] | Hand over".
  - **Ask for input chips:**
    - "Threshold: Low": a 5-stop slider. At the top stop a yellow warning says "Fin will always ask".
    - "👥 Ask All teammates".
    - "⚙ Configure": a drawer with Priority (5 cards with signal-bar icons), Review cycle (2 cards) and Timeout ("If there is no response after [24] hours [0] minutes" plus 3 cards).
  - **Buttons:** trash, "▶ Enable", Cancel, "✓ Save".
- **Guidance card:**
  - Title with status and "New" pills, stats, and a textarea "Write here…".
  - Floating round buttons `{·}` and lightbulb-sparkle.
  - A toggle "Ask a teammate for input before escalating" with "⚙ Configure".
  - Footer pills, trash, Cancel, and split "Publish ▾".

**MagpieReply today:**
- Rules: a list with ↑/↓ reorder buttons, a sentence summary, Switch, Edit and Delete. The editor is a Dialog with Field/Operator/Value rows and Then: hand to a team (with priority) or stay out.
- Guidance: inline textareas.

**MagpieReply target:**
- **Section headers:** a round slate-12 icon. Rules uses `i-lucide-code-xml`; Escalation guidance uses `i-lucide-navigation`. Both sections collapse.
- **Rule cards:**
  - Cards are edited in place, Fin style, with no dialog.
  - Collapsed, a card shows the title and pills: status, action (`i-lucide-user` "Hand off" / `i-lucide-message-circle-question` "Ask a teammate" / `i-lucide-volume-x` "Stay out"), and scope ("Signed-in on Chat").
  - Stats line: "Used {n} · Solved {pct} · Handed off {pct}".
- **Expanded card:**
  - **When:** chips `i-lucide-users` "Audience is Everyone" and `i-lucide-message-square` "Channel is All".
  - "+ Add filter" opens a menu with group counts: `i-lucide-user` Customer › / `i-lucide-building-2` Company › / `i-lucide-tags` Magpie attributes › / `i-lucide-message-square` Channel ›. The menu has a search box and breadcrumbs ("Magpie attributes › Issue type").
  - A condition shows as a segmented chip "field | is | value | `i-lucide-x`".
  - **Magpie will:** a segmented "Hand off | Ask a teammate (Beta) | Stay out".
    - Hand off shows Team and Priority selects.
    - Ask a teammate shows the chips `i-lucide-sliders-horizontal` "Ask when unsure: Low ▾" (3 stops: Low, Medium, Always) and `i-lucide-users` "Ask {team}", plus `i-lucide-settings` "Configure".
    - Configure opens a drawer: Priority (radio cards with `i-lucide-signal-low`/`-medium`/`-high` and `i-lucide-circle-alert` for Urgent), Review (Send right away / Show the teammate first), and Timeout (hours + minutes, then Keep waiting / Send Magpie's draft / Hand off to {team}).
  - **Footer:** `i-lucide-trash-2`, a Switch "On", Cancel, Save.
  - **Reorder:** a drag handle `i-lucide-grip-vertical` replaces the ↑/↓ buttons. The first rule that matches wins.
- **Guidance cards:**
  - The same card style.
  - A textarea with floating `i-lucide-braces` (insert field) and `i-lucide-sparkles` (check writing).
  - A toggle "Ask a teammate before handing off", with Configure.
  - The §1.4 pill row and split "Publish ▾".
- **Built-in rules** go in a third, read-mostly section: `i-lucide-shield` "Always on". Each row has a Switch:
  - "Customer asks for a person"
  - "Customer repeats themselves 3 times"
  - "Customer is angry"
  - "Still writing after 2 Magpie answers (Auto)" (today's hard-coded rule)

---

## 8. Train › Procedures

### 8.1 List

**Fin [seen]:**
- **Header:** "Procedures" and black "+ New procedure ▾". The menu has "✨ Let AI draft your procedure" and "+ Create from scratch".
- **Filters:** "Search…" and "State is any".
- **Section header:** "Procedures: Automate complex queries with step-by-step instructions for Fin."
- **Row cards:**
  - A grey square icon, the bold name with a green "Live" pill, and a one-line trigger.
  - Monospace stats: "Triggered: 0 • Pending: 0 • Resolved: 0 • Handed off: 0 • Escalated: 0".

**MagpieReply today:** rows with title, the "when" text, channels, "{n} problems" and a status label, plus filters for Status and Channel.

**MagpieReply target:**
- **Header button:** "+ New procedure ▾", with `i-lucide-sparkles` "Draft it with AI" and `i-lucide-plus` "Start from scratch".
- **Row cards:**
  - A `i-lucide-list-checks` tile on `bg-n-alpha-2`, the name and status `Label`.
  - The "when" line.
  - Monospace stats (`font-mono text-n-slate-11`): "Started {n} · Waiting {n} · Solved {n} · Handed off {n}".
  - The problems count stays in ruby.

### 8.2 "Draft it with AI" modal

**Fin [seen]:** steps 1/2.
- A big textarea with a gradient border and the placeholder "Describe a process and AI will pull context from your workspace to create a first draft. Paste your existing SOP…" (5,000 characters).
- Context chips: "⚙ Get orders" and "<·> First name", plus "+". The "+" offers "Add context: Data connectors / Intercom attributes".
- Template tabs: Examples | SaaS | Ecommerce | Fintech | Gaming. Each tab has 3 rows with "↑ insert".
- "Continue".
- The result shows a bar "Procedure drafted" with "✓ Keep", "↺ Clear and try again" and "Clear".

**MagpieReply target:**
- A `Dialog` `width="2xl"`.
- The textarea has an `outline-n-brand` focus style, plus "{n} / 5,000".
- Chips: `i-lucide-cable` connector and `i-lucide-braces` field, plus `i-lucide-plus`.
- Tabs: Examples / SaaS / Ecommerce / Fintech, each row with `i-lucide-arrow-up` "Use".
- "Draft steps" button.
- The result bar uses `i-lucide-check` "Keep", `i-lucide-rotate-ccw` "Try again" and "Clear".

### 8.3 Editor

**Fin [seen]:**
- **Header:** title, a "⑂ 1" release pill, ⋯, history, ⚙, "Test", and split "Publish changes ▾".
- **Unsaved bar.**
- **Floating outline button:** list icon with a count.
- **Availability pill.**
- **Triggers:** "Based on the conversation" text, plus chips "☰ Train Fin on examples (0)", "Everyone ▾" and "All channels ▾".
- **Guidance:** a "Workspace guidance" multi-select and "Custom guidance".
- **Instructions:** a numbered list. The placeholder is 'Tell Fin what to do next. Type "@" for tools...'.
- **"@" menu,** grouped, each item with a coloured tile:
  - Logic & flow: Condition (lavender ↦), Run sub-procedure, Create sub-procedure
  - Data: Read attribute (blue <·>), Update attribute (yellow ↑), Create attribute
  - Knowledge: Look up content (green book)
  - Routing & ending: Handoff to ticket (peach ticket), Loop in teammate, Handoff to team, End (pink ×)
  - Others: Wait for reply, Call data connector, Wait for webhook
- **Inline rendering:** chips such as "⚙ Call: Get Recent Transactions". Conditions render as 4.1/4.2 with monospace IF / ELSE IF / ELSE and boxed conditions. End renders as a pink chip 'End: "Anything else I can help you with?"', and clicking it opens the End panel (message + No action / Close / Close and block replies).
- **Settings modal:** tabs "End message" and "Reasoning" ("Enable Procedure Switching").

**MagpieReply today:**
- Back link, a problems box, Title, "When should Magpie use this?", channel radios and checkboxes, and an On switch.
- Steps use a Kind Select with ↑/↓/trash buttons.
- Footer: Save / Discard / Delete.

**MagpieReply target:**
- **Header** (§1.4): `i-lucide-history`, `i-lucide-settings`, `i-lucide-flask-conical` "Test" (opens Preview with this procedure forced), and split "Publish ▾".
- **Sections:**
  - **Triggers:**
    - "When should Magpie use this?"
    - The chip `i-lucide-list` "Examples ({n})" opens a panel with "Use when" / "Don't use when" tabs.
    - The §1.4 audience and channel pills.
  - **Guidance:** a multi-select of guidance categories, and "Extra guidance for this procedure".
  - **Steps:** keep the structured step list. Replace the Kind Select with an **"Add step" menu** grouped Fin-style, each item with a tile icon:

    | Group | Step | Icon | Tile color |
    |---|---|---|---|
    | Say and do | Instruction | `i-lucide-text` | slate |
    | Logic | If / otherwise | `i-lucide-git-branch` | violet |
    | Logic | Run another procedure | `i-lucide-corner-down-right` | violet |
    | Logic | Wait for reply | `i-lucide-hourglass` | violet |
    | Data | Look it up in an app | `i-lucide-cable` | teal |
    | Data | Read a field | `i-lucide-braces` | blue |
    | Data | Update a field | `i-lucide-arrow-up` | amber |
    | Knowledge | Look up content | `i-lucide-book-open` | teal |
    | Routing and ending | Hand off to a team | `i-lucide-users` | ruby |
    | Routing and ending | Create a ticket | `i-lucide-ticket` | ruby |
    | Routing and ending | End | `i-lucide-x` | ruby |

  - **Step numbering:** monospace "1.", "2."; branches are numbered "3.1 IF" / "3.2 OTHERWISE" in a bordered box. Reorder with `i-lucide-grip-vertical`.
  - **End step:** a ruby chip with the end message. Clicking it opens a side panel: Message, plus radios No action / Resolve the chat / Resolve and close.
- **Outline:** a floating `i-lucide-list-ordered` button with the step count.
- **Settings dialog:** tabs "End message" and "Switching", with the checkbox "Let Magpie switch to another procedure when the customer changes topic".

---

## 9. Train › Skills (Phase 7)

**Fin [seen]:**
- **Header:** "Skills" with a blue "Beta" pill, plus "Data connectors", "Learn ▾" and black "+ New skill".
- **Filters:** Availability and Channels.
- **Table:** Name | Availability | Channels | metrics.
- **"+ New skill" menu:** "✦ Let Operator draft your skill", "+ Create from scratch", and the template "Proactive outreach".
- **Editor:** §1.4 header, a yellow warning card "Replies may not reach Fin", and sections Triggers / Tools / Instructions.
  - **Triggers:** a yellow chat-bubble icon with "Based on the conversation", a textarea, and chips Examples / Everyone / All channels. "+ Add trigger" offers Website element click / API call / Inbox trigger.
  - **Tools:** "Built-in tools", each with a wrench icon and an orange toggle: Send an email (off), Add a note, End skill, Close conversation, Read customer data, Use Fin Memory. Added tools appear as coloured rows, and "+ Add tool".
  - **Version history:** a timeline with "Live" / "Previously live" pills.
  - **"Publish changes" modal:** "Version note (optional)" with a 0/300 count.

**MagpieReply target:**
- **List:** the same shape.
  - `i-lucide-wand-sparkles` "Skills" with a "Beta" `Label`.
  - "+ New skill ▾": `i-lucide-sparkles` "Draft it with AI" / `i-lucide-plus` "Start from scratch".
- **Editor sections:**
  - **Triggers:** `i-lucide-message-circle` "When the customer says…", with an examples chip (10 or more required), audience and channels. "+ Add trigger" offers `i-lucide-square-dashed-mouse-pointer` "A click on your site" / `i-lucide-webhook` "An API call" / `i-lucide-inbox` "A teammate starts it".
  - **Tools:**
    - Built-in rows with `i-lucide-wrench` and a Switch: Send an email (off), Add a private note, End the skill, Resolve the chat, Read customer data.
    - Added rows use the same tile icons as procedure steps.
  - **Instructions:** a textarea where "@" inserts a tool chip.
- **Publish:** opens a "Version note" dialog (0/300).

---

## 10. Releases and version history

**Fin [seen]:**
- **Releases list:** "+ New release", and filters Status and Contributor.
- **Rows:** a branch icon in a pastel tile, name and description, "N changes", avatars, and a status ("● A/B test (20%)" / "● Draft" / "● Merged").
- **Shipping:** publish now, schedule, gradual rollout, A/B test.

**MagpieReply target:**
- Start with **version history** only. Every Publish writes a row to `agent.releases`: who, when, a note, and the changed sections.
- **Page:** Settings › Versions, or the sidebar version chip.
- **Rows:** `i-lucide-git-commit-horizontal`, "Published by {name} · {time}", the note, chips for the changed sections, and "Roll back". A teal "Live" `Label` marks the current version, and slate "Previously live" marks the others.
- **PublishBar's "Publish"** opens a small dialog with "What changed? (optional)" (0/300).
- Leave out drafts, scheduling and A/B tests for now.

---

## 11. Test

**Fin [seen]:**
- **Test › Evals:**
  - Header: "Tags", "Operator", and black "+ New eval ▾" (Create manually / Upload a CSV).
  - "Search evals…", "+ Add Filter", "10 evals".
  - Columns: Eval name (flask tile + ▶ run on hover) | Result | Tags | Last run | Last run by | Last updated | Created.
  - Result pills: green "1/1 Passed", yellow "4/6 Passed", red "0/1 Passed", grey "1 Not run".
- **Simulation editor:** "‹" back, name, Save, black "▶ Run".
  - Step "1 Simulate customer".
  - "Simulate as" chips.
  - "Customer's opening message" with "Upload image".
  - "Additional details from customer".
  - "Customer data available to Fin" rows and "+ Add attribute".
- **Batch tests:** 50 questions per group, rated Good / Acceptable / Poor.

**MagpieReply today:** one Tests page with the replay test and question sets.

**MagpieReply target:**
- **Test › Question sets:**
  - The table style of Fin's evals.
  - A `i-lucide-flask-conical` tile and ▶ `i-lucide-play` run button.
  - Result pills: teal "{n}/{m} passed" when all pass, amber when some pass, ruby when fewer than half pass, slate "Not run".
  - Columns: Last run, Run by.
  - "+ New set ▾": Write questions / Upload a CSV.
- **Test › Replay:** today's replay test, unchanged.
- **Test › Simulations (Phase 7):** the Fin editor layout. A run shows Pass/Fail with a reason, and "Run all".

---

## 12. Deploy

**Fin [seen]:**
- **Channel page:** "Chat" with "Simple deploy" and a "Not live ▾" pill.
- **Tip card:** "Not ready to go live? With Ask for input…" with "Set up".
- **Vertical flow**, three stages, each with an icon and clickable rows (label + grey summary + ›):
  1. 🖐 (yellow hexagon) **"When a customer starts a conversation"**
     - "Customers see Fin: Users, Leads, and Visitors"
     - "In selected channels: Web, iOS, and Android"
     - "Fin introduces itself: Enabled"
  2. Fin logo **"Fin answers the customer"**
     - "Using support content: 51 help center articles, 12 snippets…" (or a yellow "! More content required")
     - "Following guidance: 21 rules"
  3. Person icon (mint) **"If Fin can't resolve the conversation"**
     - "Hands over or escalates: Assign to Tier 1 Support"

**MagpieReply today:** a Channels page with a row per inbox: an Off / Draft / Auto segment, an audience Select and the widget code.

**MagpieReply target:**
- **Deploy › {channel type}** pages:
  - Header: "{Chat}" and a status pill ▾ (teal "Live" / amber "Draft only" / slate "Off").
  - The three stages as `rounded-xl` cards joined by a thin vertical line:
    1. `i-lucide-hand` on `bg-n-amber-3`: **"When a customer writes"**. Rows:
       - "Who Magpie answers: Everyone"
       - "Inboxes: Website, Support email"
       - "Mode: Auto / Draft"
       - "Magpie introduces itself: On"
    2. Magpie logo on `bg-n-slate-12`: **"Magpie answers"**. Rows:
       - "Using content: 3 websites, 12 snippets, 40 files". When there is no content, show an amber `Label` `i-lucide-circle-alert` "Add content first".
       - "Following guidance: 14 guidelines"
       - "Procedures: 3 on"
    3. `i-lucide-user` on `bg-n-teal-3`: **"When Magpie can't solve it"**. Row: "Hands off to: Billing team (rules: 4)".
  - Each row ends with `i-lucide-chevron-right` and opens the page or drawer that sets it.
- **Inbox rows:** the Off / Draft / Auto segment moves into the "Mode" row's drawer, with one line per inbox.
- **Widget code:** stays on the Chat page under the flow.

---

## 13. Analyze

**Fin:** Performance (resolution rate, involvement rate, CX score), Topics, Monitors. The report tiles were seen only blurred.

**MagpieReply target:**
- Move Overview, Performance and Traces under Analyze.
- **Performance:** a row of 4 stat tiles above the existing weekly chart:
  - `i-lucide-circle-check` "Solved by Magpie" %
  - `i-lucide-users` "Handed off" %
  - `i-lucide-message-circle` "Chats Magpie joined"
  - `i-lucide-wallet` "Spent this month"
- Topics and Monitors wait for a later plan.

### Sessions and Spend

Sessions replaces Traces under Analyze. It lists one row per conversation, and each row opens a turn view that shows the rules Magpie matched, the tools it ran, the sources it used, the fact check and the cost. Spend shows what you paid over 7, 30 or 90 days and lets you set a monthly limit and a limit for each conversation. When a conversation reaches its limit, Magpie hands the chat to your team and adds the `needs-human` label, so the customer always gets a person. Turn records are kept 180 days. The design and tasks are in `docs/superpowers/plans/2026-12-20-ai-agent-sessions.md`.

---

## Not copied

- **Operator** (Fin's built-in assistant chat): Claude Code and the MCP server already fill that role.
- **Voice preview and the Voice channel.**
- **Python and code transforms, and "Run code" tools.**
- **Release A/B tests and gradual rollout.**
- **Fin's Goals page:** no screen or help article exists. The nav item was seen, but Intercom has only described it as a plan ("Fin will also have goals to pursue").
