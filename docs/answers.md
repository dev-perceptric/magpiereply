# Answers

The Answers page shows a team what its customers ask most, and how many of those questions Magpie can already answer. When something is missing, or two pages disagree, Magpie asks a person. That way a new agent is ready for real questions early, and nobody has to write everything down first.

You'll find it in the dashboard under AI Agent, then Train, then Answers.

## How it finds answers

1. **It lists the questions.** Magpie reads past conversations if someone switches that on, because real questions beat guesses. With few or no conversations, it adds the questions customers of that kind of business usually ask.
2. **It checks each one against the team's content.** That covers websites, files, help centers and snippets. Websites are read with contact, shipping, returns, pricing and FAQ pages first, so a big shop's product pages don't use up the 50-page limit.
3. **It sorts what it found:**

| Result | What it means | What happens next |
|---|---|---|
| Found | A page says it outright | It's saved with a link to the page |
| Conflict | Two pages give different answers | A person picks one |
| Missing | No page says it | A person answers, or the agents take a message |
| Live | It depends on the customer or the day, like an order's status | It's looked up through connectors and never saved |

An answer only counts as found when it points to a real passage. If the AI can't name one, the question goes to Missing.

## When it asks

Magpie asks about five questions at most at a time, so it stays quick. Questions that could cost money come first, then the ones customers ask most. Each can be answered with one click on a suggestion, in the person's own words, or skipped. Skipped questions wait under Missing answers, and the next search checks whether the content covers them by then.

Open questions also show on Overview under Needs you, so they're easy to find later.

A teammate's past reply can show up as a suggestion, with a link to the conversation. It never becomes the answer by itself, because it may have been a one-time favor.

## Who wins when things disagree

A person's answer beats any page. It's saved as a snippet in Content, and the brain follows snippets over pages. To change it, edit it on either page. Deleting the snippet deletes the answer too.

## How it stays fresh

Websites are read again every day for teams with chat on or a published phone agent. Magpie keeps the exact words each answer came from. When a page no longer says them, only that answer is checked again. If the page doesn't answer it anymore, the question goes back to the team.

## Phone agents

Every voice agent uses the shared answers unless someone switches that off on its Content page. Text written on the agent itself wins over a shared answer to the same question. New answers reach published agents within about a minute, without publishing anyone's unfinished edits.

`agent-api` sends those updates, because it's the only service with the voice provider's key. `agent-worker` finds and checks the answers.

## Limits

- 5 searches a team each month, and up to 30 questions in each.
- Up to 150 conversations from the last 90 days. Emails, phone numbers and card numbers are hidden before the AI reads them.
- An answer is up to 1,000 characters, so it's short enough to say on a call.
- Rechecks stop once the team reaches its monthly spending limit.
- Websites that only show their text after scripts run may come back nearly empty. Uploading a file or writing a snippet covers those for now.

## Running cost

These are estimates from the size limits, at $2 per million tokens read and $10 per million written. No real search has been measured yet, so please check them against Spend after the first few.

| Part of one full search | Tokens | Cost (check) |
|---|---|---|
| Listing the questions (150 long conversations) | about 117,000 read, 4,000 written | ~$0.27 |
| Checking 30 questions, 6 passages each | about 40,000 read, 6,000 written | ~$0.14 |
| **Full search** | | **~$0.41** |
| Second look at skipped questions (up to 30) | about 40,000 read, 6,000 written | up to ~$0.14 |

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Claude tokens, one full search a team each month (check) | ~$21 | ~$205 |
| Claude tokens, all five searches with a second look (check) | ~$140 | ~$1,400 |
| Rechecks when pages change, about 20 answers a team each month (check) | ~$4 | ~$40 |
| Voyage embeddings, one short search per question (check) | under $1 | under $1 |
| Servers and Postgres storage | $0 more | $0 more |

Longer instructions could raise what a phone call costs if the voice provider starts charging for the words an agent reads. It's worth watching on its pricing page (check).

A good next step is to add a website in Content, then press Find answers and see what your agents already know.
