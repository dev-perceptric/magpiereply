---
title: How to Calculate the Cost of an AI Support Agent
desc: Calculate the real cost of an AI support agent, with a formula to copy, six tools priced for the same team, hidden fees and the point where it pays off.
keyword: how to calculate the cost of an ai support agent
kind: guide
topic: 54
group: Set up an AI agent
published: 2026-12-30T08:10-05:00
checked: 2026-12-26
---
A pricing page says $19. The bill says $491.

Nobody lied to you. The $19 was for one seat, you have five people, and the AI is charged separately by a unit you've never had to count before. Five seats and 400 solved conversations at $0.99 each, and there's your $491.

So before you compare tools, do the math once with your own figures. It takes about 20 minutes. In this guide we'll do it for one team from start to finish, with real prices from six tools, and then work out whether the whole thing is worth paying for.

::answer
To calculate the cost of an AI support agent, add up four things for a month: seats, AI usage, extras, and the time your team spends setting it up and looking after it. Then divide the AI part by the number of conversations it solves, and compare that with what a person's time costs for the same conversation.

- AI usage depends on whether you pay per resolution or per conversation.
- Work it out at twice your volume too. Seats stay the same, and usage doesn't.
- Count your own hours. They're real money.
::end

## The Formula

::copy AI support agent cost formula
Monthly cost =
  seats × price per seat
+ paid AI units × price per unit
+ extras (add-ons, channel fees, branding)
+ setup hours × hourly cost ÷ 12
+ monthly upkeep hours × hourly cost

Paid AI units =
  if you pay per conversation: conversations the AI replies in
  if you pay per resolution: conversations the AI replies in × resolution rate

Cost per solved conversation =
  (everything above except the seats you'd pay for anyway) ÷ conversations the AI solves
::end

You need six numbers from your own business. If you don't have exact ones, a rough guess is fine for the first round.

| Number | Our example |
|---|---|
| People who need a seat | 5 |
| Conversations a month | 1,000 |
| Conversations the AI replies in | 800 |
| Share of those it solves alone | 50%, so 400 |
| Minutes a person spends per conversation | 6 |
| Cost of an hour of your team's time | $30 |

The example is a made-up meal kit company with five people on support. 200 of its 1,000 conversations are complaints and refunds, which go straight to a person. The AI takes the first reply on the other 800 and solves half.

Is 50% realistic? Nobody can tell you before you've tried. Vendors publish averages in the 70s, by their own definitions. I'd plan with 50% and be happy if it's more.

## Step 1. Add Up the Seats

Count everyone who needs to log in and reply, including the person who only covers Fridays.

Then check two things on the pricing page: whether the price is for yearly billing, and which plan has what you need. The cheapest plan often leaves out things like WhatsApp, automation or a second inbox.

For our five people, on the lowest plan of each tool that covers email and chat:

| Tool | Seats | Per month |
|---|---|---|
| Help Scout Standard | 5 × $25 | $125 |
| Intercom Essential | 5 × $29 | $145 |
| Zendesk Suite Team | 5 × $55 | $275 |
| Freshdesk Growth | 5 × $19 | $95 |
| LiveAgent Starter | 5 × $15 | $75 |
| MagpieReply | Unlimited on every plan | $0, the plan comes in step 2 |

All of these are prices for yearly billing. MagpieReply's plan price in the next step is the monthly one. Intercom currently charges new customers $19 for that seat, which is how the bill at the top came to $491. We used the regular $29 here because discounts end. We only found email named as a channel on Freshdesk's pages, so check its chat options before you count on them.

## Step 2. Add Up the AI Usage

Here's where the same 800 conversations turn into very different numbers.

**Tools that charge per resolution** bill for the 400 that get solved:

- Help Scout: 400 × $0.75 = **$300**
- Intercom's Fin: 400 × $0.99 = **$396**
- Zendesk: 25 are included with five Suite Team seats, so 375 × $1.50 = **$562.50**. Without a commitment it's $2.00 each, or $750.

**Tools that charge per conversation or session** bill for all 800, solved or not:

- Freshdesk: 8 packs of 100 sessions × $49 = **$392**. Your first 500 sessions are free, once.
- MagpieReply: 800 fit in the Growth plan, which covers 1,000 and the whole team = **$149**

**LiveAgent does it differently.** It charges nothing for AI, and you connect your own account with OpenAI, Anthropic or Google. LiveAgent puts a typical chat at about $0.11, from its own support team. At 800, that's around **$88**, paid to the AI company.

## Step 3. Put It Together

| Tool | Seats | AI | Total a month | At twice the volume |
|---|---|---|---|---|
| MagpieReply | Included | $149 | **$149** | $399 |
| LiveAgent | $75 | ~$88 | **~$163** | ~$251 |
| Help Scout | $125 | $300 | **$425** | $725 |
| Freshdesk | $95 | $392 | **$487** | $879 |
| Intercom | $145 | $396 | **$541** | $937 |
| Zendesk | $275 | $562.50 | **$837.50** | $1,437.50 |

The last column is worth a look. We doubled the conversations and kept the five people. Seats stay put, and usage doubles. For MagpieReply that means a bigger plan, because 1,600 is past Growth's 1,000. If you expect to grow, or you have a wild December, the usage price matters far more than the seat price.

MagpieReply is ours, so take its row with the right amount of salt. It's close to LiveAgent at this volume, and at twice the volume LiveAgent costs less. The lowest line on a table isn't the best tool for everyone, either. Intercom and Zendesk do a lot that we don't, and they connect to far more apps. And a cheap agent that solves 20% is more expensive than a pricey one that solves 60%, as you'll see in step 5.

## Step 4. Look for the Extras

These don't show up in the big font. Go through the list and add the ones that apply to you:

- **AI help for your team.** It's often sold separately from the AI that talks to customers. Zendesk's Copilot is $50 per agent a month and Intercom's is $29, both billed yearly. For five people that's $250 or $145.
- **Voice.** Fin charges $1.99 per voice outcome, about double its chat price.
- **WhatsApp fees.** Meta charges businesses per message, on top of your tool. Since October 2026 that includes [service replies after the first 1,000 a month](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) for each number. Front adds a 20% fee to Meta's costs.
- **Removing their logo.** It's $99 a month at Chatbase, and $59 at SiteGPT if you pay monthly.
- **Minimums.** Fin on top of another help desk starts at $49 a month, which includes 50 outcomes.
- **A year upfront.** Every Yuma plan has a 12-month commitment. A low monthly price doesn't help if you want to leave in March.

The meal kit company has none of these, so its extras are zero. Yours probably won't be.

## Step 5. Work Out If It's Worth It

Now add your own time. Our team spends 25 hours setting things up: sorting conversations, fixing pages, testing. At $30 an hour that's $750, or $62.50 a month over the first year. Then someone spends an hour a week reading replies and fixing content, which is about 4.3 hours, or $130 a month.

Take Help Scout as the example, because it's in the middle of the table. The seats don't count here, since the team needs an inbox either way.

| | Per month |
|---|---|
| AI usage | $300 |
| Setup, spread over a year | $62.50 |
| Upkeep | $130 |
| **Cost of the AI** | **$492.50** |
| Conversations solved | 400 |
| **Cost per solved conversation** | **$1.23** |

A person takes 6 minutes per conversation. At $30 an hour, that's **$3.00**. So the 400 solved conversations would have cost $1,200 of someone's time, and the AI saves about $708 a month.

But that rests on the 50%. Change it and look what happens:

| AI solves | Conversations | Cost of the AI | Cost for each one | Saved per month |
|---|---|---|---|---|
| 10% | 80 | $252.50 | $3.16 | -$12.50 |
| 30% | 240 | $372.50 | $1.55 | $347.50 |
| 50% | 400 | $492.50 | $1.23 | $707.50 |
| 65% | 520 | $582.50 | $1.12 | $977.50 |

At 10% you lose money. The team breaks even at about 86 solved conversations a month, or roughly 11% of the ones the AI replies in. That's the most useful number on this page, because you can check it in the first month.

### Find your own break-even

::copy Break-even formula for per-resolution pricing
Conversations the AI must solve each month =
  (monthly setup share + monthly upkeep) ÷ (cost of a person's time per conversation − AI price per resolution)

Our example: ($62.50 + $130) ÷ ($3.00 − $0.75) = 86
::end

If you only get 60 conversations a month, no AI agent will get you to 86. Write good saved replies and save yourself the project.

## What the Numbers Leave Out

A few things don't fit in the table, and you should think about them anyway.

**Saved hours aren't money until you use them.** 40 hours saved a month is $1,200 on paper. If nobody's schedule changes, you've bought your team some breathing room. That can be worth it, but don't promise your boss a smaller budget.

**Wrong answers have a price.** One wrong promise about a refund can eat a week's savings. Air Canada was told to [pay a customer after its chatbot gave him the wrong policy](https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-february/bc-tribunal-confirms-companies-remain-liable-information-provided-ai-chatbot/).

**Night and weekend answers are worth more than $3.** If someone asks about allergens at 9 PM and gets an answer, you may keep an order you'd have lost. We left it out because you can't measure it before you start.

**Handed-over conversations get faster, too.** If the agent has already asked for the order number, your teammate saves a minute or two. We didn't count that either, so the example is a bit on the careful side.

## What an AI Agent Costs in MagpieReply

You've seen the total above. Here's how it's built. Starter is $49 a month with 300 AI conversations, Growth is $149 with 1,000, and Business is $399 with 3,000. Every plan has unlimited teammates and the same features, and there are no extra charges. A conversation counts when Magpie sends at least one answer, and that covers everything it answers there for 7 days. Conversations your team handles alone are free.

Two things to know before you put it in your spreadsheet. A conversation Magpie has answered counts even if it ends up with your team, because we don't charge by resolution. And these are early access prices. New accounts get 14 days of Starter free, with no card, and you only pay if you pick a plan. If you pick one early, the first payment waits until your free days end.

For the meal kit company, 800 AI conversations is past Starter's 300, so Growth at $149 is the one. If a busy month goes past 1,000, the bill stays the same. Magpie hands new conversations to the team until the next month, or the company moves up to Business.

::magpie Price it with your own numbers | Three plans, one price a month, and no charge for the conversations your team answers. | /pricing/ | See pricing

## Conclusion

Work out the total for your team at your volume, then the cost of one solved conversation, then the number you need to break even. After that, a pricing page can't surprise you.

Start by timing yourself on the next ten conversations. Include the time spent hunting for the answer in other tabs. It's easy to leave out, and that one number moves every other line in the sheet.

## FAQ

### How much does an AI support agent cost per month?
For a team of five with 1,000 conversations a month, the six tools we priced came to between about $149 and $838, seats included. A very small team can start under $50. Enterprise platforms rarely publish a price.

### Is it cheaper to pay per resolution or per conversation?
It depends on how many conversations the AI solves. Per resolution is safer when you expect a low rate, and per conversation gets better as the rate goes up. We show the exact crossover in [how to compare per-resolution and per-conversation pricing](/blog/how-to-compare-per-resolution-and-per-conversation-pricing/).

### What does one AI customer service conversation cost?
From published prices, about $0.11 to $2.00 in fees. Add your setup and upkeep time to get the real figure. In our example, a $0.75 resolution came to $1.23.

### Are there free AI support agents?
Some have small free allowances. Tidio gives you 50 AI conversations once, and tawk.to has a free AI tier for sites with little chat traffic. They're fine for testing. At a few hundred conversations a month, you'll be paying someone.

### How soon does an AI support agent pay for itself?
With the numbers above, the $750 of setup time is paid back in about a month: $1,200 of time saved, minus $430 of usage and upkeep, leaves $770. That only happens once the agent is solving its share, so give it two or three months.

## Related Posts

- [How to Compare Per-Resolution and Per-Conversation Pricing](/blog/how-to-compare-per-resolution-and-per-conversation-pricing/)
- [Best AI Customer Service Software With Flat Pricing](/blog/best-ai-customer-service-software-with-flat-pricing/)
- [How to Choose an AI Customer Service Agent](/blog/how-to-choose-an-ai-customer-service-agent/)
- [How to Improve an AI Agent's Resolution Rate](/blog/how-to-improve-an-ai-agents-resolution-rate/)
- [Best AI Customer Support Software for Small Businesses](/blog/best-ai-customer-support-software-for-small-businesses/)
