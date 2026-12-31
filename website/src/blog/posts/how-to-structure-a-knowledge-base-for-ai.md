---
title: How to Structure a Knowledge Base for AI
desc: Structure a knowledge base so AI finds the right answer. Split pages by question, keep exceptions close, remove duplicates, and test it with 20 questions.
keyword: how to structure a knowledge base for ai
kind: guide
topic: 92
group: Help center and knowledge
published: 2027-03-19T09:10-04:00
checked: 2026-12-26
---
A person can read a messy page and work it out. They skim, they notice that the paragraph at the bottom changes the one at the top, and they use common sense.

An AI agent usually doesn't read your page at all. It reads a few pieces of it. If the rule is in one piece and the exception is in another, it may only see the rule, and then it'll tell a customer something that's half true with complete confidence.

So structuring a knowledge base for AI comes down to one idea: every piece should make sense by itself. Here's how to get there, using a real-looking mess as an example.

::answer
To structure a knowledge base for AI, give each question its own article or its own clearly named section, and keep the answer, its conditions and its exceptions together. Name products and plans in full, keep one source for each fact, and archive old pages. Then test it with 20 real questions and fix whatever comes back wrong.

- Write sections that make sense when read alone.
- Delete duplicates, because the AI can't tell which one is right.
- Keep live data, such as order status, out of it.
::end

## How AI Reads Your Knowledge Base

Most AI support tools work in roughly the same way. This is called retrieval, and it has four steps:

1. The tool cuts your content into passages, often a few paragraphs each.
2. A customer asks a question.
3. The tool searches for the passages that match best, and keeps a handful.
4. The AI writes an answer from those passages.

Step 3 is where structure matters. The AI doesn't see the other 200 passages. It doesn't know that page 9 has a footnote. If the right piece isn't in the handful, then as far as the AI is concerned, it doesn't exist.

This is also why "just upload everything" tends to disappoint. More content means more passages competing for the same few places.

## The Example: One Page That Tries to Do Everything

Say you rent out party tents. You have a single page called "Rental Terms". It's 1,400 words long, and it contains these three bits, far apart from each other:

> **Section 2.** Cancellations are free up to 14 days before the event. After that, the deposit is kept.
>
> **Section 7.** Large structures follow separate conditions due to the crew required.
>
> **Section 11.** For the above, the period is 30 days. In case of official storm warnings, see our weather policy.

A customer asks: "Can I cancel the 60-person tent if it's going to rain?"

The search finds Section 2, because it's the one about cancellations. The AI replies that cancelling is free up to 14 days before. For a 60-person tent, that's wrong. The correct period is 30 days, and it was in Section 11, which never says "cancel" or "tent". It only says "for the above".

Nobody wrote anything false. The answer was simply in three pieces.

Here's the same content, restructured:

> **Cancel a tent for 50 or more people**
>
> You can cancel a tent for 50 or more people for free until 30 days before your event. After that, we keep the deposit, which is 25% of the price. These tents need a crew of four, so we book people early.
>
> **If the forecast is bad:** normal rain isn't a reason for a free cancellation. If the national weather service issues a storm warning for your event day, you can move your booking to another date within 12 months at no cost.
>
> For tents under 50 people, the limit is 14 days. See "Cancel a tent for fewer than 50 people".

Now a single passage has the size, the period, the deposit and the rain. Whichever sentence the search lands on, the rest comes with it.

## 1. Give Every Question Its Own Page or Section

Split long pages by question, and not by length. A page called "Rental Terms" answers fifteen questions badly. Fifteen short pages answer one each.

You don't have to turn everything into separate articles. A page with clear headings works too, as long as each heading says what's under it. Compare:

| Heading | What an AI (and a person) can tell from it |
|---|---|
| Section 7 | Nothing |
| Important information | Nothing, but louder |
| Cancellation | Something |
| Cancel a tent for 50 or more people | Everything it needs |

## 2. Make Each Section Stand Alone

Imagine that someone tears one section out of your page and hands it to a stranger. Would they understand it?

Watch out for these:

- **"As mentioned above" and "see below".** There's no above. Say it again, in a few words.
- **"It", "this" and "they" at the start of a section.** Name the thing.
- **Headings that only make sense under another heading.** "Exceptions" under "Cancellations" becomes just "Exceptions" once it's cut loose. Write "Cancellation exceptions".
- **"The same applies to small tents."** The same what?

You'll repeat yourself a little. That's fine. People land in the middle of pages from Google all the time, so they'll be grateful too.

## 3. Keep Rules and Exceptions Together

This is the most expensive mistake on the list. "Delivery is free" on one page and "except on islands" on another gives you a very happy customer on an island, until the bill arrives.

Put them in the same paragraph if you can: "Delivery is free within 40 km, except to islands, where the ferry costs $60."

If a rule changes by size, plan or country, use a small table with the full name in every row. Don't leave cells empty to mean "same as above".

| Tent size | Free cancellation until | Setup crew |
|---|---|---|
| Tents under 50 people | 14 days before the event | 2 people |
| Tents for 50 to 100 people | 30 days before the event | 4 people |
| Tents over 100 people | 60 days before the event | 6 people |

## 4. Keep One Source for Each Fact

Search your own site for your most important number, such as a price or a deadline. How many places is it in? For a lot of companies it's the pricing page, the FAQ, two blog posts and a PDF from 2024. They don't all agree.

A person would probably trust the newest one. An AI may not know which that is, so it picks one or mixes them.

Decide where each fact lives, and make everything else link there:

- **Prices:** the pricing page
- **Deadlines and conditions:** the help article
- **Contact and opening hours:** the contact page

Then clean up the rest. Update it, remove the number, or take the page out of what the AI can read. Old blog posts can stay on your website. They don't have to be in your AI's library.

## 5. Use the Words Your Customers Use

Your team says "marquee, 6 x 12". Customers say "the big white tent for about 60". A good search matches on meaning, so it'll often cope, but help it along where the gap is wide.

- Put the common name in the title and the official one in the text: "Tent for 60 people (Marquee 6 x 12)".
- Include the exact wording of error messages, codes and model numbers. People paste those in.
- Keep a short glossary for terms that sound alike. If "deposit" and "security deposit" are different things, your customers are confused as well.

## 6. Decide What Stays Out

An AI agent will repeat what it reads, so think about what it's reading.

| Keep it in | Leave it out |
|---|---|
| Published help articles | Drafts and "work in progress" pages |
| Current prices and conditions | Last season's offers |
| Product pages | Press releases and old news |
| Policies that customers may see | Internal discount rules and margins |
| How to check an order | The order's status today |

The last row is a common mix-up. A knowledge base holds things that are the same for everybody. "Where's my order?" has a different answer for each person, and it needs a lookup in your order system or a colleague. No amount of structure will fix that one.

And watch for one-off favors. If you refunded somebody after 40 days because their wedding was cancelled, that's a kind thing to do. It shouldn't become an example that your AI learns from.

## A Structure You Can Copy

For the tent company, the whole thing could look like this. It's 14 articles, and it covers most of what people ask.

::copy Knowledge base outline
Choosing a tent
- Which tent size do I need?
- What's included with each tent?
- Tent prices by size

Booking
- Book a tent
- Change your booking
- Cancel a tent for fewer than 50 people
- Cancel a tent for 50 or more people
- Bad weather and storm warnings

Delivery and setup
- Delivery areas and costs
- What we need from you before setup
- Can I put a tent on concrete?

Payment
- Deposits and when you pay
- Ways to pay
- Damage and what it costs
::end

Three levels is as deep as you need to go: category, article, heading. Customers browse by category. The AI mostly doesn't care about categories, so don't spend a week on them.

## Fix What You Have in One Afternoon

You don't have to rewrite everything. List your pages in a spreadsheet and give each one a verdict:

- **Keep:** answers one question, still true.
- **Split:** answers several. Start with the ones people ask about most.
- **Merge:** two pages, same question. Keep the better one.
- **Archive:** out of date, or nobody has asked in a year.

Say you have 60 pages and end up with 25 to keep, 8 to split, 15 to merge and 12 to archive. You only have to write for 23 of them, and you can do the 8 splits this week, since that's where the wrong answers come from.

## Test It With 20 Questions

Take 20 real questions from your inbox, typed the way customers typed them. Ask your AI each one and write down what happened:

| Result | What it usually means | What to do |
|---|---|---|
| Right | It found the piece and used it | Nothing |
| Half right | It found the rule and missed the exception | Put them together |
| Wrong number | An old page got in the way | Remove or update it |
| "I don't know", but you have a page | The words don't match | Change the title or the first sentence |
| "I don't know", and you have no page | You found your next article | Write it |

Look at which passages the AI used, if your tool shows them. It turns guesswork into a quick fix, because you can see that it picked the 2024 PDF.

Change the pages, then ask the same 20 questions again. Keep that list. It'll be useful each time you change a policy.

## How MagpieReply Uses Your Knowledge Base

[Magpie](/features/knowledge/) reads three things: published articles in your [help center](/help-center/), websites and files. Articles are read again every 15 minutes, and websites every day, up to 50 pages each. It searches by meaning and by keyword, and keeps the best four passages for its answer. So the advice above about standing alone applies to our own product as much as any other.

Every reply lists its sources. In Traces, admins can see which passages it found and which ones it kept. A second model checks each claim in a chat or email reply against them, and if something isn't backed up, a person gets the chat.

The check catches a claim that isn't in your content. It can't catch content that's wrong. If two of your pages disagree, tidying them up is still a job for you. Magpie is in early access.

::magpie See which page answered which question | Magpie lists its sources under each reply, so a wrong answer leads you to the page to fix. | /help-center/ | See the help center

## Conclusion

Good structure for AI looks a lot like good structure for people in a hurry: one question at a time, exceptions next to the rule, full names, and no old copies lying around.

Start with the policy that has the most exceptions. Print the page, cut it up by heading, and read one piece at a time. If a piece doesn't make sense in your hand, it won't make sense to the AI.

## FAQ

### Do I need a separate knowledge base for AI?
Usually not. One set of articles for customers and AI is easier to keep up to date. Keep a small separate set only for facts that the AI needs and customers don't, and assume that it may repeat them.

### How long should articles be for AI?
Short enough to cover one question. A few hundred words is common. Longer pages can work if each heading is clear and each section makes sense by itself.

### Can AI read PDFs?
Most tools can. Text PDFs are fine, and scanned ones are less reliable. A web page is easier to update, so move the facts that change often out of the PDF.

### Does the format matter, such as Markdown or HTML?
Less than people think. Real headings, real lists and real tables matter. Text inside images usually doesn't get read.

### How often should I update it?
Change it on the day the policy changes. Then run your 20 questions every couple of months, and after any big update to your prices or products.

## Related Posts

- [How to Write a Help Article](/blog/how-to-write-a-help-article/)
- [How to Create a Help Center](/blog/how-to-create-a-help-center/)
- [Best AI Knowledge Base Software](/blog/best-ai-knowledge-base-software/)
- [How to Stop AI Chatbots From Making Things Up](/blog/how-to-stop-ai-chatbots-from-making-things-up/)
- [How to Train an AI Agent on Your Help Center](/blog/how-to-train-an-ai-agent-on-your-help-center/)
