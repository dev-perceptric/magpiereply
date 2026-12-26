---
title: How to Automate Customer Service With AI (and What to Skip)
desc: How to automate customer service with AI, one step at a time: what to automate first, what to keep with people, and how to work out the hours saved.
keyword: how to automate customer service with ai
kind: guide
topic: 47
group: Set up an AI agent
published: 2026-12-27T08:40-05:00
checked: 2026-12-26
---
Ask ten people what "automate customer service with AI" means and nine will describe a chatbot. The chatbot is one piece of it, and it's rarely the piece you should do first.

Think about what happens to a single customer email. Somebody opens it, works out what it's about, decides who should take it, looks up the answer, writes a reply, and maybe sets a reminder to follow up. Only one of those six steps is writing the reply. AI and simple rules can help with all of them.

This guide shows you how to look at that whole chain, choose the parts worth automating, and do it in an order that won't blow up in front of your customers.

::answer
To automate customer service with AI, sort a month of conversations by topic, then automate the steps around them from the safest to the riskiest: sorting and routing first, then drafting replies, then answering simple questions without a person. Keep refunds, complaints and unusual cases with your team.

- Automate a topic only when the answer is written down and it's the same for everyone.
- Use plain rules where they work. They're free and predictable.
- Measure hours saved, and how many customers come back with the same question.
::end

## What Can You Automate in Customer Service?

Here's the chain again, with what does the job today and what could do it.

| Step | What automating it looks like | Risk if it's wrong |
|---|---|---|
| Sorting | Labels each message by topic or language | Low, someone relabels it |
| Routing | Sends invoices to billing, bugs to support | Low, it gets passed on |
| Finding the answer | Pulls up the right article for your teammate | Low, they can ignore it |
| Drafting | Writes the reply, a person sends it | Low, a person reads it first |
| Answering | Replies to the customer by itself | Medium, the customer reads it first |
| Doing | Issues the refund, changes the order | High, it's money or data |

The table is also the order I'd do it in. Each row builds some trust, and some data, for the next one.

A lot of teams start at row five because that's what the demo shows. Then the first bad answer lands, somebody important sees a screenshot, and the whole thing gets switched off in week two. Rows one to four would have saved them hours with nobody noticing a thing.

## 1. Find Out Where Your Time Goes

Take last month's conversations. All of them if you can, or a random 200. For each, note the topic and roughly how many minutes it took.

Say you run an online plant shop with two people on support and about 620 conversations a month. It might come out like this:

| Topic | Per month | Minutes each | Hours |
|---|---|---|---|
| Where's my order? | 170 | 4 | 11.3 |
| Plant care ("why are the leaves yellow?") | 140 | 7 | 16.3 |
| Shipping cost and areas | 95 | 3 | 4.8 |
| Arrived damaged | 80 | 11 | 14.7 |
| Changes and cancellations | 75 | 6 | 7.5 |
| Everything else | 60 | 8 | 8.0 |
| **Total** | **620** | | **62.6** |

Two things jump out. Order tracking has the most messages, but plant care takes the most time. And damaged plants are only 13% of the messages and nearly a quarter of the hours.

If you'd gone by gut feeling, you'd have automated order tracking and stopped there. The minutes column is the one that changes your mind, so don't skip it.

## 2. Decide What to Automate, Topic by Topic

For each topic, ask three questions:

1. Is the answer written down somewhere?
2. Is it the same for everybody who asks?
3. If the AI gets it wrong, can we fix it with a short apology?

Three yeses, and AI can answer it alone. Two, and AI should write a draft or collect the details. One or none, and it stays with a person.

For the plant shop:

- **Shipping cost and areas:** yes, yes, yes. Automate it.
- **Plant care:** yes if the care guides are decent, mostly yes, yes. Automate it, and have the AI ask what plant it is and how often it's watered.
- **Where's my order?** Written down, but in the store system, and different for each customer. The AI needs access to order data to answer it. Until it has that, a tracking link in the shipping email and on the site does more good than any bot.
- **Arrived damaged:** the policy is the same for all, but the decision costs money. Let the AI say sorry, ask for the order number and a photo, and pass it on.
- **Changes and cancellations:** a person, for now.

## 3. Start With Rules Before AI

Some of this doesn't need AI at all. If a message comes from your supplier's domain, it goes to the purchasing person. If it arrives at 2 AM, the customer gets a note saying when you open. If it contains "invoice", it gets a billing label.

Every decent help desk has rules like these. They run the same way each time, they don't cost anything per message, and when one misfires you can see exactly why. AI is better for the messy part: a customer who writes three paragraphs about their cat before mentioning that the pot is cracked.

A reasonable first set of rules:

- Label messages with obvious keywords (invoice, tracking, wholesale)
- Send each label to the right person or team
- Set high priority for words like "urgent", "cancel" or "legal"
- Send an away message outside your hours, with the time you're back

That's an hour of work, and your inbox already feels calmer.

## 4. Let AI Write Drafts

Next, let the AI write the reply and have a person check it. If you only do one step on this list, I'd pick this one. The savings are real, and a person still reads everything.

Take a plant care question that used to take seven minutes: find the care guide, remember the details, write something friendly. With a draft waiting, it's a minute or two to read, adjust and send. Do that for 140 conversations and, at 2 minutes each, you've gone from 16.3 hours to 4.7.

It also shows you what the AI doesn't know yet. When a draft is wrong, look at what it read. Usually there's a page missing or two pages arguing with each other. Fix the page, and every later draft gets better.

## 5. Let AI Answer the Simple Topics Alone

After a couple of weeks of drafts, you'll have a topic or two where your team just presses send. Those are ready to run on their own.

Do it by topic and by channel, never all at once. The plant shop might start with shipping questions on website chat. If that goes well for two weeks, add plant care. Then do the same on email.

Put these in place first:

- An easy way to reach a person, in every conversation
- A rule that hands over when the AI has no source for its answer
- A limit on tries. Two answers that didn't help are enough
- Somebody who reads a sample every week

## 6. Be Careful With Actions

"AI that takes action" is the phrase of the moment, and some tools do it well. Gorgias can cancel orders, and Fin can complete multi-step tasks in other systems. If a big share of your messages end with somebody clicking the same three buttons in Shopify, it's worth looking at.

Before you hand over the buttons, though, set limits a computer can enforce. A refund cap. A list of order states it may touch. A person who approves anything above a number you pick. "Use good judgment" isn't a limit.

If you're not sure, wait. The first five steps cover most of the hours.

## How Much Time Does It Save?

Let's do the plant shop, carefully. After three months:

| Topic | Before | After | What changed |
|---|---|---|---|
| Shipping | 4.8 h | 1.2 h | AI answers 3 in 4 alone |
| Plant care | 16.3 h | 4.7 h | Drafts, 2 minutes each |
| Arrived damaged | 14.7 h | 9.3 h | Photo and order number already there, 7 minutes each |
| Where's my order? | 11.3 h | 7.9 h | Tracking link on site cuts 30% of messages |
| Changes, everything else | 15.5 h | 15.5 h | Nothing yet |
| **Total** | **62.6 h** | **38.6 h** | **24 hours a month saved** |

The shop and its numbers are made up, so run your own. But look at where the hours come from. No single line is a miracle. Shipping, the one topic that's fully automated, saves less than four hours. Most of the saving comes from drafts and from customers sending a photo up front.

Take something off for upkeep, too. Reading a sample and fixing pages costs an hour or so a week, which leaves about 20 hours. That's still half a working week each month, for two people.

::note Watch the number that can fool you
A closed conversation isn't always a solved one. People give up on bots quietly. Check how many customers write again within three days about the same thing. If that number climbs while your "automated" number climbs, you're moving work to next Tuesday.
::end

## What Not to Automate

I'd leave these alone, even if the tool says it can handle them:

- Complaints from people who are already angry
- Anything where you'd bend the rules for a good customer
- Bad news: a lost parcel before a birthday, a discontinued plan
- Your biggest accounts
- The first few weeks after a launch or a price change, when you need to hear everything yourself

There's more on this in [using AI without losing the human touch](/blog/how-to-use-ai-in-customer-service-without-losing-the-human-touch/).

## Automate Customer Service With MagpieReply

We make MagpieReply, and it covers the middle of that list. The inbox has rules for sorting, labels and assignment, plus saved replies and macros. Magpie, the AI agent, drafts replies from your website, help articles and files. When you trust it, you switch a channel to Auto, and it answers alone there and hands over what it can't source.

The end of the list isn't there yet. Magpie doesn't issue refunds or change orders, and Shopify order lookups are still on the way, so "Where's my order?" would go to your team. If store actions are your main need, Gorgias is a better fit today. Magpie is also in early access, so expect it to grow while you use it.

::magpie Start with drafts | Connect one channel and let Magpie write while your team sends. | /ai-agent/ | See the AI agent

## Conclusion

Automating customer service with AI works best when it's a bit boring. Sort first, then draft, then answer the plain questions, and leave the hard conversations with people who can make a decision.

This week, do the table with the minutes column. It takes an evening, and it'll probably surprise you.

## FAQ

### What part of customer service should you automate first?
Sorting and routing, because mistakes there are cheap. Then let AI draft replies for a person to send. Answering customers directly comes after that, starting with topics that have one clear answer.

### Can AI fully replace a customer service team?
I wouldn't plan on it. AI can take a large share of simple questions, but somebody still has to handle exceptions, upset customers and decisions about money, and keep the content correct.

### How much does it cost to automate customer service with AI?
It depends on how the tool charges. Some charge per resolved conversation, others per conversation the AI joins, and most add a seat price. We worked through real prices in [how to calculate the cost of an AI support agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/).

### Do small businesses need AI for customer service?
Not always. If you get five messages a day, saved replies and a good FAQ page may be enough. AI starts to make sense when the same questions eat hours every week, or when people write at night and leave before you wake up.

## Related Posts

- [How to Set Up an AI Agent for Customer Service](/blog/how-to-set-up-an-ai-agent-for-customer-service/)
- [How to Automate Repetitive Customer Questions](/blog/how-to-automate-repetitive-customer-questions/)
- [How to Calculate the Cost of an AI Support Agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/)
- [Best Customer Service Automation Software](/blog/best-customer-service-automation-software/)
- [How to Scale Customer Support Without Hiring](/blog/how-to-scale-customer-support-without-hiring/)
