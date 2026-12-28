---
title: Per-Resolution vs Per-Conversation Pricing: How to Compare
desc: AI customer service pricing per resolution or per conversation? Use one formula to find the crossover, see who counts what, and spot the traps in the wording.
keyword: ai customer service pricing per resolution
kind: guide
topic: 55
group: Set up an AI agent
published: 2026-12-30T13:05-05:00
checked: 2026-12-26
---
One AI agent costs $0.99 per outcome. Another costs $0.49 per session. Which is cheaper?

It looks like a trick question, and it is. The first one can cost you half as much as the second, or twice as much, with the same customers asking the same things. It depends on a number that neither pricing page can tell you.

This guide shows you what that number is, how to work it out, and what the words "resolution" and "conversation" mean at each vendor, since that's where most of the surprises are.

::answer
Per-resolution pricing charges you only when the AI solves a conversation. Per-conversation pricing charges for every conversation the AI takes part in, solved or not. To compare them, divide the per-conversation price by the per-resolution price. If your AI solves a bigger share than that, paying per conversation is cheaper.

- Example: $0.49 ÷ $0.99 = 49%. Above 49% solved, the $0.49 session wins.
- Read how each vendor defines a resolution. Many count a customer who stops replying.
- Not sure of your rate yet? Per resolution is the safer way to start.
::end

## What Each Pricing Model Charges For

Think of two plumbers. One charges you when the leak is fixed. The other charges per visit. The first sounds fairer, until you ask who decides that it's fixed.

| Vendor | You pay for | Price |
|---|---|---|
| Help Scout | A conversation its AI resolves without your team | $0.75 |
| Fin (Intercom) | An outcome: solved, no further question, or a finished Procedure | $0.99 |
| Zendesk | An automated resolution, with no escalation to a person | $1.50 committed, $2.00 without |
| Hiver | A verified resolution, plus a smaller fee for some handoffs | $0.80, and $0.25 per handoff |
| Freshdesk | A session with the AI, solved or not | $49 per 100, so $0.49 |
| eesel AI | A ticket or chat, however long | $499 for 1,000, so about $0.50 |
| Agentforce | A conversation, or credits per action | $2.00 per conversation |
| MagpieReply | A plan with a set number of conversations the AI answers | $149 for 1,000, so about $0.15 |

Those are the prices on each company's site in December 2026. Seats are extra at Help Scout, Intercom, Zendesk, Hiver and Freshdesk. If you add Fin to a help desk you already have, there's no seat fee, but the minimum is $49 a month.

There's a third model, credits or messages, and we'll get to it below.

## The Formula That Compares Them

::copy Break-even resolution rate
Break-even rate = price per conversation ÷ price per resolution

If your AI solves MORE than this share, per conversation is cheaper.
If it solves LESS, per resolution is cheaper.
::end

Let's put real prices in it:

| | vs Help Scout ($0.75) | vs Fin ($0.99) | vs Zendesk ($1.50) |
|---|---|---|---|
| Freshdesk ($0.49) | 65% | 49% | 33% |
| eesel AI (about $0.50) | 67% | 50% | 33% |
| MagpieReply Growth (about $0.15) | 20% | 15% | 10% |
| Agentforce ($2.00) | never | never | never |

Read it like this: a Freshdesk session is cheaper than a Fin outcome once more than 49% of your AI conversations get solved. Compared with Help Scout, you'd need 65%. The eesel AI and MagpieReply rows assume you use the whole plan. If you use half of it, each conversation costs twice as much, so double the percentage.

Agentforce's conversation price is higher than all three resolution prices, so on this math it can't win at any rate. Salesforce also sells credits per action at $0.10 each, and that's the option to look at for short, simple jobs.

## A Worked Example With 1,000 Conversations

Say you run support for a ski rental company, and in January the AI takes part in 1,000 conversations. You don't know yet how many it'll solve, so work out three versions.

| AI cost for the month | 30% solved | 50% solved | 70% solved |
|---|---|---|---|
| Help Scout, $0.75 | $225 | $375 | $525 |
| Fin, $0.99 | $297 | $495 | $693 |
| Zendesk, $1.50 | $450 | $750 | $1,050 |
| Freshdesk, $0.49 | $490 | $490 | $490 |
| eesel AI, 1,000 plan | $499 | $499 | $499 |
| MagpieReply Growth | $149 | $149 | $149 |

(These are AI costs without seats, except for MagpieReply, where $149 is the whole plan, inbox and team included. For Zendesk, take off the few resolutions your seats include. Freshdesk's one-time 500 free sessions aren't counted.)

Two patterns show up. In the top three rows, the bill goes up as the AI gets better. In the bottom three, it doesn't move.

So with per-resolution pricing, your own hard work raises your bill. You spend March rewriting help articles, the rate climbs from 50% to 70%, and Fin goes from $495 to $693. You're getting more for it, and it's probably still cheaper than a person. But it's a strange feeling the first time.

With per-conversation pricing you get to keep that improvement. The flip side is January at 30%, when you paid $490 and 700 of those customers still ended up with your team.

## Read What Counts as a Resolution

This is the part to read twice. "Resolved" sounds like the customer was happy. In practice, the vendor is making a guess from what the customer did next.

Fin counts an outcome when the customer confirms, when they don't ask for more help after the answer, or when it completes a Procedure, even one that ends in a handoff. Help Scout counts one if the customer got an AI answer and then didn't escalate, search, ask more or say they need help. Zendesk says it bills for requests solved by the AI without any escalation to a person.

All of that is reasonable, and all of it includes some people who gave up. Someone who reads a useless answer, sighs and closes the tab looks exactly like someone who got what they wanted.

You can measure this yourself. Say Fin bills you for 500 outcomes, and you find that 60 of those customers wrote again within three days about the same thing. Then 440 were really solved, and your true price is $495 ÷ 440, or $1.13 each. That's still not bad. It's just not $0.99.

Do the same with per-conversation tools. At Freshdesk, $490 ÷ 440 is $1.11. With an honest count, the two are nearly the same.

## What Counts as a Conversation

Per-conversation pricing looks simpler, and it has its own small print.

- **Empty chats.** Someone types "hi" and leaves. If the AI said hello back, that may be a paid conversation. If 80 of your 1,000 are like that, it's $39 a month at $0.49.
- **Spam.** Tidio says spam doesn't count, and neither does flagged spam at Botpress. Ask the others.
- **Time limits.** A Freshdesk email session lasts 72 hours from the first email. If the customer replies on day four, a new one starts.
- **Your team's conversations.** Botpress and Tidio count conversations your people handle toward the same quota. Others only count the AI's.
- **Packs and expiry.** Sessions sold in hundreds mean you pay for 900 when you use 810. Unused ones may expire with your billing cycle.

## What About Credits and Messages?

Some tools charge per message or per credit. Chatbase, SiteGPT and My AskAI are examples. You can't compare those until you turn them into conversations.

Take 20 real conversations and count the AI replies in each. If the average is 3 and a tool charges by message, one conversation is 3 messages. My AskAI does this for you: one credit is two AI replies, which it puts at about one chat ticket, and extra tickets on its Pro plan cost around $0.12.

Watch for multipliers. At SiteGPT, a message on the better model uses 10 times the quota, so 4,000 messages become 400. If the page doesn't say how many credits a normal reply uses, ask before you sign up.

## Which Pricing Model Should You Choose?

| If you... | Lean toward |
|---|---|
| Have never used an AI agent and don't know your rate | Per resolution |
| Have thin help content that you'll improve over time | Per resolution, then look again in six months |
| Get lots of simple, repeated questions | Per conversation |
| Already solve more than half with AI | Per conversation |
| Need the same bill every month | A flat plan, or a hard spending limit |
| Get many long, complicated cases | Per resolution, since most will go to a person |

There's one more thing to weigh, and it's about what each side wants. A vendor paid per resolution wants the AI to solve more, which is good. It also gains from counting generously. A vendor paid per conversation has no reason to stretch the definition, and also less to lose if the AI is mediocre. Neither one is dishonest. You just want to know which question to keep asking.

## Questions to Ask Before You Sign

::copy Pricing questions for an AI agent vendor
1. Write down exactly when we're charged. What if the customer stops replying?
2. If the AI answers and then hands over to our team, do we pay?
3. If the same customer writes back two days later about the same problem, is that a second charge?
4. Do spam, tests and "hello" messages count?
5. Can we see a list of every charged conversation, and dispute one?
6. What happens at our limit? Does the AI stop, or does the price keep going up?
7. Do unused units roll over?
8. What would we have paid with last month's numbers: [conversations] in total, [share] solved?
::end

Number 5 tells you a lot. If you can open the list and read 20 billed conversations, you can check the definition for yourself in half an hour. Do that in the first month, whichever model you pick.

## How MagpieReply Charges

We chose per conversation. But you pay for them as a plan, at one price a month: Starter is $49 with 300 AI conversations, Growth is $149 with 1,000, and Business is $399 with 3,000. A conversation counts once Magpie sends at least one answer, and that covers everything it answers there for 7 days. If the customer comes back later and Magpie answers again, that's a new one. Drafts that a person on your team sends don't count, and neither do conversations your team handles alone.

There are no extra charges. At the limit, Magpie hands new conversations to your team until the next month, or you move up a plan.

The downside is the one described above: if Magpie answers and then hands the customer to your team, the conversation still counts. We think that's fair, because nobody has to argue about what "solved" means. And in a month when you use only part of the plan, each conversation works out more expensive. If you'd rather pay only for solved conversations, Help Scout and Fin are the ones to look at.

These are early access prices. New accounts get 14 days of Starter free, with no card, so you can count your own conversations before you pay.

::magpie See the whole price list | Three plans, one price a month, and your team's own conversations are free. | /pricing/ | See pricing

## Conclusion

Divide the conversation price by the resolution price, and compare the result with the share your AI really solves. That one division settles most of these comparisons.

If you don't have a rate yet, plan with 40% and 60% and see whether the winner changes. When it doesn't, stop worrying about pricing and choose the agent that gives better answers. That's worth more than ten cents either way.

## FAQ

### What does per-resolution pricing mean?
You pay a fixed fee each time the AI solves a customer's conversation without a person. If it can't, and hands over, you usually don't pay. The exact rule differs by vendor, so read the definition.

### What is a typical price per AI resolution?
In December 2026, Help Scout charges $0.75, Fin $0.99 and Zendesk $1.50 to $2.00. HubSpot says it charges [$0.50 per resolved conversation](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete), on plans that include its Customer Agent.

### Do you pay when the AI hands over to a person?
With per-resolution pricing, mostly no, but there are exceptions. Fin counts a completed Procedure that ends in a handoff, and Hiver charges $0.25 for handoffs after its AI finishes a Skill. With per-conversation pricing, yes, as long as the AI replied.

### Is outcome-based pricing the same as per resolution?
Nearly. An outcome can include more than a solved question, such as a finished task or a saved cancellation. That makes the definition even more important.

### How do I find my AI resolution rate before I buy?
Test it. Run 50 real past questions through a trial and count how many it answers correctly without help. It'll be a rough figure, but it's based on your customers, and a vendor's average isn't.

## Related Posts

- [How to Calculate the Cost of an AI Support Agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/)
- [Best AI Customer Service Software With Flat Pricing](/blog/best-ai-customer-service-software-with-flat-pricing/)
- [Fin AI Agent Alternatives](/blog/fin-ai-agent-alternatives/)
- [Zendesk AI Agents Alternatives](/blog/zendesk-ai-agents-alternatives/)
- [How to Choose an AI Customer Service Agent](/blog/how-to-choose-an-ai-customer-service-agent/)
