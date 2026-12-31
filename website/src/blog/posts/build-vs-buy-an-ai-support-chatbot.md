---
title: Build vs Buy an AI Support Chatbot
desc: Build vs buy an AI chatbot for support: what building involves, a worked cost for both, the volume where building can win, and a scorecard to fill in.
keyword: build vs buy ai chatbot
kind: guide
topic: 288
group: Set up an AI agent
published: 2027-04-20T14:10-04:00
checked: 2026-12-31
---
Your developer built a chatbot demo on Friday afternoon, and it's good. It read the help pages, it answered your three hardest questions, and it cost less than a coffee to run.

So why would anyone pay for one?

It's a reasonable question, and the honest answer is that the demo is the cheap part. This guide shows what comes after it. We'll price both routes for the same made-up company, find the point where building starts to pay, and give you a scorecard for your own decision. We sell a ready-made one, MagpieReply, so check our reasoning as you go. You can swap in your own numbers everywhere.

::answer
Buy an AI support chatbot if your questions are common ones and you want it running this month. Build one if it's part of your product, needs something no vendor offers, or handles very high volume with developers to look after it. Many teams do best with a mix: buy the inbox and the AI, then build one connection to their own data.

- The AI model is a small part of the cost of building.
- Developer time, first to build and then to maintain, is the largest.
- In our example, running costs only cross at about 9,500 conversations a month.
::end

## What Do "Build" and "Buy" Mean for a Support Chatbot?

There are really four options, and the two in the middle get forgotten.

| Option | What you do | Good for |
|---|---|---|
| Buy a finished tool | Add your website and content, set the rules | Most small and mid-size teams |
| Use a no-code builder | Design the conversation yourself on someone's platform | Teams with special steps and no developers |
| Buy, then connect your own data | Use a finished tool, and write one small service it can ask | Teams with a developer for a week or two |
| Build it all | Write the chat, the search, the checks and the inbox link | Companies where the chatbot is the product |

If you're leaning toward the second row, our [list of no-code builders](/blog/best-no-code-ai-agent-builders-for-customer-service/) is the better place to start. This guide compares the first and the last, then comes back to the third.

## What Does Building a Support Chatbot Involve?

A demo needs three things: a chat box, your help pages, and an AI model reached through an API (a way for one program to use another). A chatbot that customers rely on needs all of this as well:

- **Fresh content.** When a price changes on Tuesday, the bot has to know by Wednesday. Someone writes the code that notices.
- **A way to a person.** The chat has to land in an inbox with its history, and the bot has to stop talking once a human joins.
- **Checks.** Is every claim in the reply supported by your pages? What happens if it isn't?
- **Privacy.** Card numbers get hidden, customers prove who they are, and old chats get deleted on schedule.
- **Protection from tricks.** People will try to talk it into discounts. We explain how in our guide to [prompt injection](/blog/prompt-injection-in-support-chatbots-explained/).
- **Tests.** A fixed set of questions you run after each change, so that fixing one answer doesn't break five others.
- **More channels.** Email and WhatsApp each work differently from a chat box, with their own rules.

None of these is exotic. A good developer can do every one. What surprises people is that they never quite finish, because the AI model gets replaced by a newer version, WhatsApp changes a rule, and your own website gets a redesign.

## What Does It Cost to Build an AI Chatbot?

Let's use Greenlatch, an invented company that sells garden sheds as kits. It has nine employees, four of whom answer customers, and one developer. The bot would handle 1,500 conversations a month, all on the website.

The hours and the $80 rate below are our assumptions. The developer is on the payroll, so $80 stands for what an hour of that time is worth to the company.

| Building work | Hours | At $80 an hour |
|---|---|---|
| Chat box and saved history | 60 | $4,800 |
| Handoff to a person | 50 | $4,000 |
| Reading the content and keeping it fresh | 40 | $3,200 |
| Reply checks, privacy and customer identity | 40 | $3,200 |
| Test questions and logs | 30 | $2,400 |
| Launch and early fixes | 20 | $1,600 |
| **Total** | **240** | **$19,200** |

That's six full weeks for one person. If your developer can only give it a day a week, it's 30 weeks.

### What the AI model costs

This is the number the Friday demo gets right. We used [Anthropic's published API prices](https://platform.claude.com/docs/en/about-claude/pricing) from December 2026, because it's the company whose models our own product runs on. Claude Sonnet 5.6 costs $2 per million tokens it reads and $10 per million it writes. A token is a piece of a word.

Say each conversation has four AI replies. For each reply, the model reads about 4,000 tokens and writes 250. Then a second pass checks it, reading 3,000 and writing 150.

| Part | Tokens a month | Cost |
|---|---|---|
| Reading | 42 million | $84 |
| Writing | 2.4 million | $24 |
| **Total** | | **$108** |

About seven cents a conversation. A smaller model would cost less, and longer help articles would cost more.

### What it costs to keep running

| Every month | Cost |
|---|---|
| AI model | $108 |
| Hosting and database (our guess) | $50 |
| Developer upkeep, 12 hours at $80 | $960 |
| **Total** | **$1,118** |

Twelve hours is a day and a half. It covers updates, strange answers to look into, and the odd morning when the chat won't load. The number is easy to argue with, and you should. It's also the one that decides everything, so please don't set it at zero.

## What Does It Cost to Buy One?

Here's the same volume with three ready-made tools. They count different things, so we've written down how we got each figure.

| Tool | How we counted 1,500 conversations | Per month |
|---|---|---|
| MagpieReply (ours) | Growth at $149 with 1,000 AI conversations, plus five packs of 100 at $20 | $249 |
| Chatbase | Basic at $150, plus 2,000 extra credits at $80, if each reply uses 1 credit | $230 |
| Intercom with Fin | 900 solved (60%, our guess) at $0.99, plus four seats at $29 on yearly billing | $1,007 |

Chatbase's better models use 2 to 5 credits a reply, which would raise that line. Intercom is a full help desk, so part of its price replaces other software. Our guide to [comparing AI pricing models](/blog/how-to-compare-per-resolution-and-per-conversation-pricing/) shows how to do this for any vendor.

Buying takes work too. Somebody has to tidy the help pages, write instructions and test the answers. We'll allow 30 hours at the same $80, which is $2,400. You'd do that work for your own bot as well, on top of the 240 hours.

## Build vs Buy: The Full Comparison

| Greenlatch | Build | Buy (MagpieReply) |
|---|---|---|
| Setup | $19,200 | $2,400 |
| Per month | $1,118 | $249 |
| First year | $32,616 | $5,388 |
| Three years | $59,448 | $11,364 |
| Ready to test | Six weeks or more | The same week |

At this size, building costs over five times as much across three years. And since the monthly cost is higher too, waiting longer doesn't help.

## When Does Building Become Cheaper?

Building has a high fixed cost and a tiny cost per conversation. Buying is the other way around. So at some volume the lines cross.

Using our own price list, with Business at $399 and extra packs beyond its 3,000 conversations, and keeping Greenlatch's upkeep the same:

| Conversations a month | Running your own | Buying | Time to earn back $19,200 |
|---|---|---|---|
| 5,000 | $1,370 | $799 | Never |
| 10,000 | $1,730 | $1,799 | More than 20 years |
| 20,000 | $2,450 | $3,799 | About 14 months |
| 40,000 | $3,890 | $7,799 | About 5 months |

The running costs meet at about 9,500 conversations a month. The two lower rows look tempting, and they come with a warning. A company with 20,000 AI conversations will need more than 12 hours of upkeep, a second person who understands the system, and someone to call at night. A company that size can also ask vendors for a better price than the public one.

::copy Your own break-even
A = monthly upkeep in hours x your hourly cost + hosting
B = AI model cost per conversation
C = the vendor's cost per conversation at your size
D = one-time cost to build

Running costs are equal at: A / (C - B) conversations a month
Months to earn it back: D / (C x volume - A - B x volume)

If C is smaller than B, or the last number is negative, buying is cheaper.
::end

For a rough C, divide the vendor's monthly bill at your volume by the number of conversations.

## Reasons to Build Besides Cost

Money isn't the only thing on the scale. Building makes sense when:

- **The chatbot is what you sell.** If customers choose you because of it, you'll want full control.
- **Your data can't leave your systems.** Some contracts and industries require that. Remember that calling an outside AI model also sends data out, so you'd need to host a model yourself.
- **The job is unusual.** Reading machine logs or checking a drawing isn't something support tools offer.
- **You have the people for years.** One developer who might leave is a risk. Two who know the system is a plan.

There's a legal side in Europe that few people mention. Under the EU's AI Act, the duty to tell people they're talking to AI sits mainly with the provider of the system. The [European Commission's guidelines](https://eur-lex.europa.eu/eli/C/2026/6005/oj), published in November 2026, give an example that fits here: an organization that develops a chatbot in-house and uses it under its own name counts as a provider. So if you build for customers in the EU, that job becomes yours. Ask a lawyer what else comes with it.

Building can be a joy as well, and that's fine to admit. Just give the project a budget and an end date like any other.

## The Middle Road: Buy the Base and Build One Piece

For many teams with a developer, this is the most satisfying answer. You leave the chat, inbox, checks and handoff to a vendor. Your developer writes the one thing no vendor could know: how to ask *your* system a question.

At Greenlatch, that question is "when does my shed ship?" The answer lives in a small order database. A developer can write a service that takes a verified customer's email and returns the order status, and the AI calls it when needed. That's days of work, and the result is something customers notice.

Look for three things if this appeals to you: the vendor supports your own API, the system fills in the customer's identity instead of the AI, and changes need a person's approval.

## Build or Buy Scorecard

Give each line a score from 1 (not true) to 5 (very true).

::copy Build or buy scorecard
BUILD
__ The chatbot is part of what our customers pay for
__ We need something we couldn't find in any of 3 tools we tried
__ Two or more developers can look after it for 2 years
__ We have over 10,000 conversations a month, or will within a year
__ We can wait 3 months for the first version

BUY
__ Most questions are answered on our website already
__ We want it live this month
__ We need email, WhatsApp or social channels, and a team inbox
__ Our developers have a full list already
__ We'd like someone else to handle updates and outages

Build total: __   Buy total: __
::end

If one side wins by 6 points or more, trust it. If they're close, buy first on a monthly plan. You'll learn which questions really come in, and everything you've written for the bot will carry over if you build later.

## Where MagpieReply Fits

MagpieReply is a hosted service: a shared inbox with an AI agent that answers from your website, articles and files. It's $49, $149 or $399 a month with unlimited teammates, and replies are checked against your sources before they go out on chat and email.

For the middle road, you can connect your own API for lookups. If a request would change something, an admin approves it first. It also reads from Stripe, Linear and Cal.com.

It's the wrong choice if you want to host the AI yourself, need Shopify or HubSpot connected today, or must have a vendor with security certifications. We don't list any. The product is also in early access, so some features may still change.

::magpie Try the "buy" column first | Add your website and ask it the questions your demo got right. It's free for 14 days, with no card. | /ai-agent/ | See the AI agent

## Conclusion

Build when the chatbot is your product, or when your volume and your team are both big enough to carry it. Buy when you mainly want customers to get good answers soon. And if you have one clever idea and one good developer, buy the base and build the piece that's yours.

This week, try a small experiment. Take 20 real customer questions, run them through the Friday demo and through one ready-made tool, and compare the answers side by side. Your developer will enjoy it, and you'll both know what you're choosing between.

## FAQ

### How long does it take to build an AI support chatbot?
A demo takes a day or two. A version customers can rely on took 240 hours in our example, or six weeks of one person's full time. Handoff, checks, privacy and testing use half of that.

### Is it cheaper to build your own AI chatbot?
For most small teams, no. The AI model costs little, but developer time costs a lot. In our example, building only became cheaper to run above about 9,500 conversations a month.

### Can I use ChatGPT or Claude as a customer service chatbot?
You can use the AI models behind them through an API, and that's what building means here. The apps themselves are made for you to chat with, so they don't come with a website widget or a team inbox.

### Can I start with a bought chatbot and build later?
Yes, and it's a sensible order. Keep your help articles, test questions and instructions in your own files, so they're ready to move with you.

### What's the biggest hidden cost of building?
Upkeep. Models, channels and your own content all change. Put a number of hours a month next to someone's name before you decide.

## Related Posts

- [How to Calculate the Cost of an AI Support Agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/)
- [How to Choose an AI Customer Service Agent](/blog/how-to-choose-an-ai-customer-service-agent/)
- [Best No-Code AI Agent Builders for Customer Service](/blog/best-no-code-ai-agent-builders-for-customer-service/)
- [How to Add an AI Chatbot to Your Website](/blog/how-to-add-an-ai-chatbot-to-your-website/)
