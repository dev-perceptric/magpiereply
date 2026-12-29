# What Captain does, and what Magpie should build next

Captain is Chatwoot's AI. This plan compares every feature in its help guide with what Magpie does today, then puts the missing parts in the order that helps customers most. Nothing here is built yet.

**The short version**

- Magpie is already ahead on trust: Draft mode, replay tests, a fact check before sending, versions, spending caps and phone agents.
- Captain is ahead on daily work: closing quiet chats, business hours, pictures, help for staff, and following topics over time.
- Reading the code for this plan turned up two cases where **a customer waits and nobody is told**. They come first (Step 1).
- The whole list adds about **$902 a month at Beta and $9,017 at Growth**. About $500 and $5,000 of that is already counted in `docs/ai-agent-plan.md`.

**What this is based on:** all 16 articles in the [Captain category](https://www.chatwoot.com/hc/user-guide/en/categories/captain), read in full on December 26, 2026, plus the guides for Monitors, Bot reports, automations that wait and Lesson 5, and the pricing and Captain Tools pages. Screenshots weren't examined. The Magpie side comes from this repo's code and docs. No code from Chatwoot's paid edition was used, and none may be used while building.

## 1. Fix first: two ways a customer gets stuck

Both were reproduced on December 26 with a temporary test against the agent service. Magpie sent nothing, wrote no note and didn't open the conversation.

| What the customer does | What happens today | Why |
|---|---|---|
| Sends only a photo, file or voice note to an Auto channel | Magpie skips it as "no new messages". A new chat stays in Pending, where people don't look | `jobs/turn.ts` keeps only messages with text |
| Comes back after their hand-off was resolved | The app moves the chat to Pending for Magpie, and Magpie skips it as "with people" | `handed_off` never clears, and `reopen_resolved_conversation` in `message.rb` always picks Pending when a bot is connected |

The second one also affects a teammate who assigns a handed-off chat back to Magpie: the app moves it to Pending, and the same check skips it. That case comes from reading the code and wasn't run.

There's a third, milder gap. **Nothing closes a chat that Magpie answered.** The app's auto-resolve only looks at Open chats, and these are Pending. They pile up, and "Solved by Magpie" stays low because it only counts resolved ones.

## 2. Captain and Magpie, feature by feature

### Answering customers

| Captain | Magpie today | Plan |
|---|---|---|
| Replies until it resolves or hands off | Hands off after 2 replies of its own | **Step 1:** let teams choose the limit |
| When a customer goes quiet: review it (default), always resolve, or wait. 5 minutes to 24 hours, 60 by default | Missing | **Step 1** |
| Assign a chat to the assistant from the assignee menu | The app can do it, but Magpie skips chats it handed off before | **Step 1** |
| Business hours: anytime, during or outside | Missing for chat | **Step 2** |
| Audience rules on contact details, with groups | Everyone, signed-in or visitors per channel, plus "stay silent" rules on fields such as country, company and browser language | **Step 2:** add contact labels |
| "We're away" and greeting messages are held back while it answers | Both still go out, so a customer can read "we're away" and then get an answer | **Step 2** |
| Own hand-off message, avatar and an AI label | Magpie writes its own hand-off message | **Step 2** |
| Understands pictures, and voice notes when transcription is on | Neither | **Step 3** |
| Shows sources to customers (optional) | Sources show to staff only | **Step 2,** as a switch |

### What it knows

| Captain | Magpie today | Plan |
|---|---|---|
| Web pages and PDFs up to 10MB | 5 websites, 50 files up to 20MB (Word, Excel and PowerPoint too), 200 snippets, plus Shopify, Zendesk, Intercom, Notion and Confluence | Ahead on types |
| 2,000 documents, 500 pages per crawl | 50 pages per website | **Step 5:** raise it |
| Help center must be added as a website | Read automatically every 15 minutes | Ahead |
| Websites refresh monthly, weekly or daily by plan | Daily for everyone | Ahead |
| Blocked by robots.txt: no pages and no error | "No pages with text were found" | **Step 5:** say it's robots.txt |
| Suggested FAQs, grouped and ranked by demand, with their conversations | Answers finds common questions, up to 5 searches a month. Missed questions are a newest-first list that isn't grouped | **Step 5** |
| Agents can review suggestions | Admins only | **Step 5** |
| Report a wrong message | Missing | **Step 5** |

### What it can do

| Captain | Magpie today | Plan |
|---|---|---|
| Scenarios: plain steps with linked tools | Procedures with branches, checks and versions | Ahead |
| Guardrails and response guidelines | Guidance, observations, saved replies and glossary | Same |
| Custom tools: 50 per assistant, any method, with inputs the AI fills in | 10 connectors, read only, looked up by verified email only | **Step 6** |
| Tools run write actions without asking a person | Refund approvals are built and off for now | Ahead. Keep approvals |
| Email code before private lookups | Built | Same |
| Catalog: Stripe, Cal.com, Attio, Better Stack, OpenStatus and Context.dev | Stripe, Linear, Shopify and HubSpot | **Step 6** |

### Helping staff

| Captain | Magpie today | Plan |
|---|---|---|
| Copilot panel: ask about a chat, all chats or reports | Missing. The screens are in our open source part, with nothing behind them | **Step 4** |
| Copilot makes changes after a person approves a card, which expires in 5 minutes | Missing | **Step 4** |
| Rewrite, summarize and suggest a reply | Buttons are there. They need an OpenAI key, and don't use Magpie's knowledge | **Step 4** |
| Memories saved as contact notes. The assistant itself doesn't read them | Missing | **Step 7** |
| Suggested labels and priority, and AI conditions in automations | Code is there but off. It needs an OpenRouter key | **Step 9** |
| Auto-translate both ways | The settings screen is there, with nothing behind it | **Step 10** |

### Measuring

| Captain | Magpie today | Plan |
|---|---|---|
| Handled, resolved, handed off, reopened, still closed after 7 days, time to resolve | Solved by Magpie each week, plus Sessions and Spend | **Step 8** |
| Hand-off reasons | Free text only | Recorded from **Step 1**, shown in **Step 8** |
| Ratings: AI against people | Missing | **Step 8** |
| Monitors: up to 20 topics, charts, Slack alerts, automations | Missing | **Step 9** |

### Where Magpie is already ahead

Worth saying on the site, once each is switched on for real teams:

- **Check before you trust.** Captain's Lesson 5 (April 2026) says you can't review its replies before they're sent. Magpie has Draft mode, and Auto unlocks only after a passing replay test.
- **Tests.** Question sets with expected answers, and replays of real chats. Captain has a playground.
- **A fact check** on every reply before it goes out.
- **Phone calls.** No Captain article describes the AI answering a call. It transcribes them.
- **Spending caps** in dollars, per team and per conversation.

**Be careful with price claims.** Extra Captain credits cost $20 per 1,000, so 2 cents a reply. At 2.5 replies that's about 5 cents a chat, and Magpie charges 10. The fair point is that Captain also spends credits on staff help, tests and translation.

## 3. What we won't build

| Captain feature | Why not |
|---|---|
| Credits | Teams understand "AI conversations" more easily, and billing already works that way |
| "Always resolve" | It closes chats where the customer may still be stuck, and makes the numbers look better than they are |
| FAQs from documents that go live unreviewed | Magpie reads the document itself. A second copy can go out of date |
| Several assistants per account | Each team has one chat Magpie. Splitting it touches almost every table, so wait until a team with two brands asks |
| Public site where anyone publishes tools | A lot of review work for few teams. Ready-made connectors cover it |

## 4. Rules for every step

- **AI work lives in `agent/` and `brain/`.** Rails handles permissions, sending and screens.
- **Every new behavior is off for existing teams** until an admin turns it on. The Step 1 fixes are the exception.
- **If the AI check fails, a person gets the chat.** A failure never closes a chat or changes one.
- **Text in pictures, voice notes and API answers is data,** never an instruction to Magpie.
- **Spending caps, pause switches and privacy clearing cover each new feature** from its first day.
- **Upstream screens can be reused, never paid code.** The panels in `components-next/copilot` are in the open source part. Their server side was paid, so ours is written from scratch.
- **New words say Magpie.** Each step replaces the "Captain" text on the screens it touches.

## 5. Build order

Each step works on its own, so it's fine to stop after any of them.

### Step 1: No customer is left waiting

This includes Task 6 from the [actions plan](2026-12-26-ai-agent-actions.md).

- [x] **Messages without text:** hand the chat to a person with a note such as "The customer sent a photo. Magpie can't read it yet." If there's text too, answer it and mention the file in the note.
- [x] **Coming back:** add `with_people` for who has the chat now, and keep `handed_off` as history. Resolving clears `with_people` and the reply count. Messages a teammate already answered don't count as new.
- [x] **Give it to Magpie:** assigning a chat to Magpie clears `with_people` and answers the last unanswered message. Assigning it to a person takes it back.
- [x] **Safety net:** every few minutes, find Pending chats on Magpie's channels where the customer wrote last, more than 10 minutes ago, with no turn running. Open them with a note. This also catches crashes and causes we haven't thought of.
- [x] **Reply limit:** 2 to 10 per channel. Existing teams stay on 2.
- [x] **Quiet chats:** after 10 minutes to 24 hours (60 minutes by default), Haiku picks "solved" or "needs a person" and gives a reason. "Off" is the other choice.
  - It runs only when Magpie spoke last, no person has joined, and no refund is waiting.
  - "Solved" sends an optional closing message, then resolves. "Needs a person" opens the chat with a note.
  - Before acting, it checks again that the customer hasn't written.
- [x] **Hand-off reasons:** save one of: asked for a person, missing knowledge, not set up for it, team rule, upset or legal, tool failed, went quiet, reply limit, spending limit, or something else. Past chats can't be filled in later, so it's best to start early.

Built on December 27. What came out differently:

- The safety net lives in Rails (`Magpie::WaitingCustomersJob`), because nothing inside the agent service can notice its own outage. It leaves chats older than 3 days alone, so the first run doesn't reopen weeks of them.
- New channels start with the quiet check on, at 60 minutes. The reply limit starts at 2 everywhere, until the trial chats have been run at 5.
- In Auto, Magpie now stays out of an open chat once a teammate is assigned or has replied.
- The steps of a refund don't count toward the reply limit.

Files: `jobs/turn.ts`, `repo.ts`, `trust.ts`, `http.ts`, new `jobs/quiet-sweep.ts`, a migration, `brain/magpie_brain/train.py`, `Deploy.vue`.

Tests: both stuck cases from section 1; a customer who writes while the quiet check runs; two workers at once; a failed check; "Solved by Magpie" doesn't rise when a person helped.

### Step 2: When Magpie answers, and how it looks

- [x] **Hours per channel:** anytime, during or outside business hours, using the channel's own hours and time zone. Rails tells Magpie only "open" or "closed". If hours are off for that channel, the page says the choice has no effect. Captain gives no warning there.
- [x] Check hours when a chat starts or reopens, so Magpie doesn't leave halfway through.
- [x] **Audience:** add contact labels to "stay silent" rules, so a team can keep Magpie away from VIP customers.
- [x] **Hold back "we're away" and the greeting** while Magpie answers in Auto. If it hands off outside hours, send "we're away" then.
- [x] A hand-off message the team can write, an AI label on website chat, and a switch to show sources to customers.

Built on December 27. What came out differently:

- Contact labels are a customer field that escalation rules can use, so "stay silent for VIPs" is a rule like any other. A team turns the Labels field on under Data first.
- Rails keeps a copy of four settings on the channel's bot link, so a new message never waits for the agent service.
- Sources show in website chat only, and only pages with a public address.
- Existing channels keep their greeting, away message and look. New ones start with the greeting held back and the AI label on.

Files: `repo.ts`, `train/escalation.ts`, `message_templates/hook_execution_service.rb`, the widget, `Deploy.vue`.

### Step 3: Pictures and voice notes

- [x] **Pictures:** up to 3 per turn, sent to Sonnet with the message. Larger ones are shrunk first.
- [x] **Voice notes:** written out, shown under the audio for staff, then answered like text. Up to 5 minutes each.
- [x] Other files still go to a person, with a note.
- [x] Fetch files only from the app's own storage, and check the real file type.

**One honest risk:** card and phone numbers are hidden in text before Claude sees them, and that can't be done inside a picture. So pictures stay off until an admin turns them on, with that explained beside the switch.

Built on December 27. What came out differently:

- Sonnet looks at each picture once and writes down what it shows. The reply, the fact check, the rules and both engines read text, so they all get it, and later turns don't pay for the picture again.
- What was read in a picture is masked like any other text. The picture itself still reaches the AI unmasked.
- Voice notes are off until an admin turns them on too, and need `CARTESIA_API_KEY`. Cartesia assumes English when it isn't told the language, so Magpie passes the customer's browser language. Channels without one, like WhatsApp, may get other languages back in English.
- A voice note over 5 minutes is written out for the team, and a person answers it.
- Voice notes in a chat that's already with people aren't written out.

**Cost:** the table in section 7 still holds. A picture is now read once, at roughly half a cent, which is about half of what the table counts. A minute of voice counts as $0.006 toward the spending limits (check: Cartesia's price page couldn't be opened from here).

### Step 4: Magpie for staff

- [x] **Move the reply box buttons to Claude.** Rewrites and summaries use Haiku. "Suggest a reply" uses Magpie's knowledge, guidance and tone. Hide the buttons when AI isn't set up.
- [x] **Ask Magpie panel** beside a chat: summarize, suggest an answer, what has this customer asked before, look it up in connected apps. Every answer shows its sources.
- [x] **Ask across chats:** "Which of my chats are waiting for a reply?" Each search goes through Rails as that person, so they only see what they already can.
- [x] **Changes after approval:** labels, assignee, status, priority, private notes and replies. A card lists exactly what will change. It expires after 5 minutes and covers up to 25 chats. Rails makes the change with that person's own permissions.
- [x] Text inside customer messages can't trigger a change, because only a person's click does.

**As built:**

- The buttons and the panel show when the server has Magpie set up and the account's `captain_tasks` switch is on (it's on by default). Nothing runs until someone presses a button or asks.
- Ask Magpie runs in a background job, one Claude call at a time and 8 at most. Rails finds and reads chats, and prepares changes, as the person who asked. The brain searches help content and reads connected apps. Refunds aren't offered here.
- A suggested reply is one Claude call. It isn't fact-checked like Magpie's own replies, because a person reads it before it's sent.
- A question about a customer looks them up by the email on the chat, even when they haven't signed in. The panel tells the teammate when that email isn't checked.
- An answer can only link to pages and chats Magpie really opened. Other links are taken out.
- **Fair-use limit:** 2,000 uses a month for each team, where a button press or a whole question is one use. Staff help also stops at 80% of the team's spending limit, so the rest is left for customers.
- Threads are private to the person. They're deleted 180 days after the last question, and when Shopify asks us to delete that customer's data.
- Each chat is marked before an approved change touches it, so a job that restarts never sends a reply twice. A chat it can't change is listed on the card.

**Cost:** still about $0.008 a use on average: roughly 1.5 cents for a question, under a cent for a suggested reply and far less than that for a rewrite. The limit caps the count, and the spending limit caps the dollars.

Files: `agent/src/staff.ts`, `brain/magpie_brain/{staff,writing}.py`, `app/services/magpie/staff_*.rb`, `app/models/magpie/`, `CopilotContainer.vue`, `components-next/copilot/`.

### Step 5: Knowledge that fills its own gaps

- [x] **Group missed questions** that mean the same thing, and show how many customers asked. Put them on the Answers page, so there's one list to review.
- [x] Also learn from chats where a person answered, whether or not Magpie tried. Suggest an answer from the teammate's reply, with a link to it. A person always approves.
- [x] Let agents review suggestions from chats they can open. Publishing stays with admins.
- [x] **"Wrong answer" button** on Magpie's messages. It adds the question to the list and can become a test question.
- [x] Raise websites to 500 pages each, and name robots.txt when it blocks us.

**As built:**

- Every 10 minutes a job reads chats that are due and asks Haiku for each chat's question. It joins the ones that mean the same, with each other and with what's already on the Answers page. A chat is due an hour after Magpie missed it or a teammate answered it, so the teammate has time to finish. One marked wrong is due right away.
- Chats a teammate answered only count on channels where Magpie is on. Their own words aren't kept.
- A new question is checked against the content first. If the content answers it, nobody is asked.
- A teammate who isn't an admin sees the training card in chats they can open. They suggest an answer there, and it waits on the Answers page under their name.
- "Wrong answer" is in the menu of Magpie's messages. The answer leaves the phone agents at once and goes back to the top of the list. Chat stops using a written answer when it's corrected. "It's right" puts it back.
- Content's Recommendations list is gone, because the Answers page is now the one list.
- When 100 questions wait for a person, new ones are left out until some are answered.
- This work stops at 80% of the team's spending limit, like the help for staff.
- Websites are read up to 500 pages, key pages first, for 10 minutes at most. Pages now come one at a time: 300 made-up pages took 33 seconds and 175 MB.

**Cost:** about $0.0002 a chat for Haiku, plus about $0.01 for each new question that's checked against the content. That's about $7 a month at Beta and $70 at Growth, if each team has 200 such chats and 10 new questions a month. Embedding a 500-page website once is about 3 cents a team (Voyage, check).

### Step 6: Connectors that take details

- [x] **Inputs:** an order number or date that Magpie asks for. The verified email is still filled in by code.
- [x] When a lookup uses a typed order number, the answer must contain the verified email. Otherwise it's dropped, so nobody can read a stranger's order by guessing numbers.
- [x] Raise the limit from 10 to 30, and warn when two connectors sound alike.
- [x] **Changes (POST, PUT, PATCH, DELETE) use the approval gate** built for refunds. A person approves each one at first.
- [x] **Ready-made connectors,** where a team only adds a key: Cal.com (bookings and open times). Add invoices and subscriptions to Stripe. Write them from each vendor's own docs, since we haven't checked the license on Chatwoot's versions.
- [x] A status page, where a team only adds its address.
- [ ] Attio (person, company and deals), once its docs can be opened from the build environment. Search results confirm how to ask for a record, but not what the answer looks like.

**As built:**

- Put `{{order_number}}` in a connector's address or JSON body, and the editor asks for a description and a type (text, number or date). A connector takes up to 5 details. Code checks and fills in each one, so nothing a customer types can change the address or the shape of the body.
- A lookup with a text or number detail can't be saved without the email check. An answer without the customer's email counts as not found.
- A change is never sent while Magpie writes its reply. The team gets a note, and a card above the reply box shows exactly what goes in, with a warning when the request doesn't say who the customer is. Administrators can approve, plus one team the connector names.
- Once approved, the change is sent one time, with an `Idempotency-Key`. The customer then gets the connector's message, which the approver can edit. If the other system fails or is slow, the card says whether it may have gone through before offering "Try again".
- The same change asked for twice stays one request. A chat can have 3 waiting. They expire after 3 days, and the pause switch for refunds stops them too.
- In the playground a change is only described. Phone agents and Ask Magpie never get changes, and phone agents skip lookups that need details.
- Cal.com needs only an API key. Magpie reads the customer's own bookings and shares open times with the booking link, so customers book for themselves. Times are in UTC.
- The status page connector reads any page made with Atlassian Statuspage, or a service that copies its format (`/api/v2/summary.json`). Magpie sees what's down, open incidents with their latest update, and planned maintenance. It's the one lookup that also works for visitors who aren't signed in, because it says nothing about a customer. Only public https addresses are read.
- Stripe now has "Subscriptions and invoices": plans, renewal or end dates, and the 10 latest invoices with their links.

**Cost:** no new paid service and no extra AI calls. Each tool adds about 100 to 200 tokens to a reply's input, which is about $0.0003 at Sonnet's price. If a team has one connector with details and 1,000 replies a month, that's about $15 a month at Beta and $150 at Growth before caching. The status page adds the same small cost as one tool, and reading it is free. Cal.com's API has no price of its own on the pages we read (check).

### Step 7: Memories

- [x] When a chat is resolved, save up to 3 useful facts, such as "Uses the Pro plan" or "Prefers email". Keep 20 per customer, and replace a fact when it changes.
- [x] Staff can see, edit and delete them beside the chat. Captain's can't be edited.
- [x] **Magpie reads them only for a signed-in or verified customer.** Otherwise someone could type another person's email and hear about them.
- [x] Never save health, payment, password or ID details. Privacy clearing removes memories too.
- [x] Off by default, with a reminder to mention it in the team's privacy policy.

As built:

- The app keeps the memories (`magpie_memories`), so they move when two contacts are merged and go when a contact is deleted. The agent service only makes the call and counts its cost.
- One Haiku call reads a chat when it's resolved. If it was resolved before, only the newer messages are read, so a fact a teammate deleted doesn't come back.
- It never keeps promises, discounts or anything that tells Magpie what to do. A fact with a card, email, phone or ID number in it is dropped, even if Claude wrote it.
- Magpie reads them when the customer is signed in, writes by email, or proved with a code that the contact's own email is theirs.
- Switch: AI Agent > Data > Memory. Turning it on reminds the admin about the privacy policy. Turning it off keeps what was saved until someone presses the delete button.
- Phone calls don't read or add memories yet.

### Step 8: Reports that say what to fix

- [x] Handled, solved, handed off, reopened within 7 days, still closed after 7 days, and time to solve, each against the period before.
- [x] **Hand-off reasons,** each with its fix: missing knowledge opens Answers, and a failed tool opens Connectors.
- [x] Ratings for chats Magpie solved, chats it helped with, and chats people handled alone.
- [x] Click any number to see its chats in Sessions.
- [x] Skip "time saved". Captain assumes 2 minutes per reply, and we have nothing to back up a number like that.

As built:

- It's on Analyze > Performance, for the last 7, 30 or 90 days. A chat belongs to the period it started in, and a rating to the period it was given in.
- A chat counts once Magpie answered it, drafted for it or passed it on. A chat it only stayed out of doesn't.
- "Still solved after 7 days" looks only at chats solved at least 7 days ago, so new ones don't make it look better than it is.
- Time to solve is the middle value, from the chat's start to the first time Magpie solved it. We only know when chats came back from now on.
- Chats people handled alone aren't in Sessions, so that ratings row opens the ratings report.

### Step 9: Sorting and topics

One small Haiku call reads a chat and answers everything at once: labels, priority, automation conditions and topics. That costs far less than a call for each.

- [x] **Labels and priority** on new chats: suggest, or apply by itself, for each label.
- [x] **"Magpie checks" condition in automations,** such as "the customer wants to cancel". It replaces the OpenRouter version.
- [x] **Topics:** describe one in plain words, preview it on recent chats, and see it over time. Up to 20 a team, starting with the last 7 days.
- [x] Slack alerts and automations fire once per chat, and only on new matches.
- [x] Wait until a chat has been still for 2 minutes before checking, so ten quick messages cost one call.

As built:

- Two minutes after a chat goes still, one job reads the new messages and answers everything in one Haiku call. It replaces the OpenRouter code, which is gone.
- Labels: the suggest button in a chat covers every label. Tick "Let Magpie add this label to new conversations" on a label and Magpie adds it by itself. Priority has one switch on the Labels page. Both start off, and Magpie never changes a priority a teammate set.
- "Magpie checks" is a condition on every automation event except "conversation updated", which fires too often to ask each time. New messages and new chats wait for the two minutes. Opened and resolved chats, delayed rules and topic matches are checked right away. If Magpie can't check, the condition isn't met, so the rule doesn't run.
- Topics are under Reports. A chat that matched stays matched. The first look and the preview never send alerts. A look back covers up to 30 days and the newest 2,000 chats.
- Checking stops near the team's spending cap, and the topic's page says so.
- Cost: about $0.0003 a call (an estimate from the prompt's length, check on the Spend page). A chat takes up to about 3 calls, so 1,000 chats cost about $0.90 a month, or $45 at Beta and $450 at Growth. That's below the $76 and $762 in the table, which counts separate calls. A first look at 2,000 chats costs about $0.60, once per topic.

### Step 10: Auto-translate

- [x] Customer messages show in the teammate's language, with "View original". Replies go out in the customer's language, with "View translated".
- [x] Private notes are never translated.
- [x] **If a reply can't be translated, ask before sending it.** Captain sends the original as typed.
- [x] Links, order numbers, code and glossary terms stay exactly as written.

As built:

- The switch is under Settings > Conversation workflow, off by default. The team picks Magpie or their own Google Translate. Anyone can turn it off for one chat from the chat's menu.
- A reply is translated before it's saved, so the customer never sees the untranslated one. When that fails, it stays in the chat, unsent, with "Try again" and "Send as written". On the mobile apps the send fails with the reason.
- Replies in one chat wait for each other, so they arrive in the order they were sent.
- The customer's language comes from their newest message that's long enough to tell. A reply typed in that language goes out as it is.
- Links, order numbers, codes and private details such as phone numbers are swapped for markers before Claude sees the text, then put back. With Google, a reply that lost a link or number counts as not translated. Google doesn't know the glossary.
- WhatsApp templates, forwarded emails, and messages from macros and automations go out as written. An HTML email's translation shows its text without the original layout.
- Translating stops near the team's spending cap, and then each reply asks first.
- Cost: about $0.0001 a message (an estimate from the prompt's length, check on the Spend page), so 900 messages a team is about $5 a month at Beta and $50 at Growth. Every message in a team with the switch on counts, in the team's own language too, because that's how Magpie learns the language.

## 6. Testing each step

1. The agent, brain, Rails and dashboard tests for what changed.
2. The trial chats (`brain/trial`) on the engine production uses, whenever a prompt changes. No more than 2 wrong, and every rule, attack and procedure test passes.
3. One team on Draft for a week, then Auto on one quiet channel.
4. Compare the real cost on the Spend page with the table below.

## 7. Monthly cost

Per team each month, this assumes 1,000 chats with about 2.5 replies each, 5 staff, and 1,100 uses of staff help. Those match `docs/ai-agent-plan.md`. The other volumes are guesses, so replace them after the first month. Claude prices are the ones in `brain/magpie_brain/engine.py`: Haiku at $0.10 and $0.50 per million tokens in and out, Sonnet at $2 and $10 (check).

| Step | What it assumes per team | Beta (50 teams) | Growth (500 teams) |
|---|---|---|---|
| 1. More replies per chat | 600 more, at the measured $0.0044 | $132 | $1,320 |
| 1. Quiet check | 1,000 on Haiku | $13 | $125 |
| 2. Hours and looks | No AI | $0 | $0 |
| 3. Pictures | 150, each read twice (picture tokens: check) | $48 | $480 |
| 3. Voice notes | 30 minutes at $0.006 a minute (check) | $9 | $90 |
| 4. Staff help | 1,100 at $0.008 | $440 | $4,400 |
| 5. Suggested answers | 300 read, 80 drafted | $41 | $405 |
| 6. Connectors with inputs | 250 lookups at $0.006 | $75 | $750 |
| 7. Memories | 1,000 written, read on every reply | $64 | $638 |
| 8. Reports | No AI | $0 | $0 |
| 9. Sorting, conditions and topics | 6,000 on Haiku, before joining them into one call | $76 | $762 |
| 10. Translation | 900 messages on Haiku | $5 | $47 |
| Servers | Runs on the ones we have (check memory after Step 9) | $0 | $0 |
| **Total** | **about $18** | **about $902** | **about $9,017** |

`docs/ai-agent-plan.md` already counts $500 at Beta and $5,000 at Growth for staff help, sorting, topics, quiet chats and translation. The new part is about **$402 and $4,017**.

**Against our prices:** a full Starter team (300 chats, 3 staff) would add about $8 a month to what we spend on its $49 plan. A full Growth team (1,000 chats, 10 staff) would add about $27 on $149. Staff help is the largest part of both, so it needs a fair-use limit from the start.

## 8. Decisions for you

| Question | What I'd pick | Needed by |
|---|---|---|
| Should new teams start with quiet chats on? | Yes, at 60 minutes. Existing teams choose | Step 1 |
| How many replies should new teams start with? | 5, once the trial passes at that number | Step 1 |
| Who writes out voice notes? | Cartesia, since we already use it for calls, if its price checks out | Step 3 |
| Is staff help included in every plan? | Yes, with a fair-use limit. It stands out against credits | Step 4 |
| Can agents review suggested answers? | Yes. Admins publish | Step 5 |

## 9. Good to know

- **Lesson 5 is older and disagrees with newer pages.** For example, it says 15 tools per account, while the December page says 50 per assistant. This plan follows the newer one.
- **`docs/ai-agent-plan.md` needs a small update.** Its comparison says Captain shows no step-by-step procedures or tests before going live. It now has Scenarios and a Playground with test settings.
- **Captain's guide changes often.** Several articles were updated on December 18, so check them again before starting a later step.
