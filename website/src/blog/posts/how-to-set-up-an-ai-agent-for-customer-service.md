---
title: How to Set Up an AI Agent for Customer Service in 7 Steps
desc: Set up an AI agent for customer service in 7 steps, from picking its first job to letting it send replies, with a two-week plan and a scope sheet to copy.
keyword: how to set up an ai agent for customer service
kind: guide
topic: 46
group: Set up an AI agent
published: 2026-12-26T15:35-05:00
updated: 2026-12-28
checked: 2026-12-26
---
Most AI agents can be switched on in an afternoon. You paste in your website address, the tool reads it, and a few minutes later something is answering questions about your business. It feels great.

Then a customer asks something slightly unusual, and you find out nobody decided what the agent should do about it.

Setting up the software is the short part. The longer part is deciding what the agent's job is, what it reads, when it steps aside and how you'll know it's doing well. This guide goes through all of it in order, using one small company as the example.

::answer
To set up an AI agent for customer service, give it one clear job, connect the content it should answer from, and write down when it must pass a customer to a person. Then test it on questions you've already answered, and run it on one channel with a person approving each reply before you let it send on its own.

- Plan on about two weeks, with most of that spent reading its answers.
- Start with questions that have one correct answer and no money attached.
- Add channels one at a time.
::end

## What You Need Before You Start

You don't need a developer, and you don't need a perfect help center. You do need these four things:

- **Your last 100 or so customer conversations.** They tell you what people ask, which is often different from what you think they ask.
- **Pages with the answers on them.** A website, help articles, a PDF price list. Anything written down.
- **One person in charge.** Someone has to read the replies and fix what's wrong. If that's "everyone", it's nobody.
- **A place where people can take over.** If the agent hands a chat to your team, your team has to see it.

Our example is a company that rents out tents, tables and lights for parties. Three people work there. They get around 25 messages a day across website chat and email, more in May and June, and the same person who answers messages also loads the van.

## Step 1. Give the Agent One Job

"Handle customer service" isn't a job description. You wouldn't say it to a new hire and walk away.

Go through your recent conversations and sort them by what the customer wanted. For the party rental company, 100 messages might look like this:

| What people asked | Out of 100 | Who should take it |
|---|---|---|
| Sizes, capacity, what's included | 31 | Agent |
| Delivery area, setup and pickup times | 24 | Agent |
| "Is it free on June 14?" | 19 | A person, because it needs the calendar |
| Changes to an existing booking | 12 | A person |
| Rain, damage and deposit questions | 9 | Agent for the policy, a person for the argument |
| Complaints | 5 | A person |

So the first job is clear: answer questions about sizes, what's included and delivery. That's 55 messages in 100, and all of them have an answer that's already written on the website.

Notice the third row. Availability is the question everybody wants automated, and it's the one the agent can't answer from a web page. Leaving it out on day one is fine. The agent can still ask for the date, the number of guests and the address, so whoever picks it up has everything.

::copy Agent scope sheet
The agent answers: [3 to 5 topics]
It answers from: [pages, articles, files]
It collects details for, then passes on: [topics that need a system or a decision]
It never handles: [complaints, refunds, legal, anything else]
It hands over to: [name or team], during [hours]
Outside those hours, it tells the customer: [when they'll hear back]
Person who reads its replies: [name]
::end

Fill that in before you open any software. It takes 15 minutes, and every later step uses it.

## Step 2. Connect Its Content

An AI agent for customer service doesn't learn your business the way a person does. It looks things up. When a question comes in, it searches the content you connected, pulls out the best passages and writes a reply from them.

So connect the pages that answer the questions in its job, and check they really do. For our tent company, that's the product pages, the delivery page, the FAQ and the rental terms.

Then read them once, slowly, and look for three problems:

1. **The answer isn't there.** "Contact us for delivery areas" tells the agent nothing.
2. **There are two answers.** The FAQ says pickup is by 11 AM, and the terms say noon.
3. **The answer is out of date.** The 40-foot tent was sold last year and still has a page.

Fix these on the page itself. Your customers read those pages too, so it isn't extra work for the sake of a bot. If you want more on this step, we wrote separate guides on [training a chatbot on your website](/blog/how-to-train-an-ai-chatbot-on-your-website/) and [training an agent on your help center](/blog/how-to-train-an-ai-agent-on-your-help-center/).

## Step 3. Set the Handoff

Do this before you touch the tone of voice. A slightly stiff agent that knows when to get a person is useful on day one. A charming one that doesn't will cost you a customer.

Decide three things:

- **When it hands over.** At minimum: when the customer asks for a person, when they're upset, when the answer isn't in its content, and on every topic in your "never" list.
- **Who gets it.** A named person or team. A shared channel that everyone assumes someone else is watching doesn't count.
- **What the customer hears.** "Someone will get back to you" is weak. "Dana will reply here before 5 PM today" is something you can plan around.

The note that goes with the handoff matters as well. A teammate should see what the customer wants and what's been said so far, because nothing annoys people more than typing it all twice.

## Step 4. Write a Few Instructions

Keep this short at first. You need the name customers will see, the tone, how long answers should be, and a handful of rules from your scope sheet. Something like:

- Ask for the event date, guest count and delivery address when someone wants a quote or a date.
- Never say an item is available. Say the team will check the date.
- When someone asks which tent fits, ask how many people and whether they'll be seated at tables.

That last one is where a good agent earns its keep. "Which tent do I need for 60 people?" has a different answer for a standing party and a dinner, and a new employee would ask the same thing.

You can add more rules when you see a reply that needs one. If you write 40 on the first day, you won't know which of them is causing the weird answer. There's a full set to copy in [how to write instructions for an AI support agent](/blog/how-to-write-instructions-for-an-ai-support-agent/).

## Step 5. Test It on Real Questions

Take 30 questions from those 100 conversations and ask the agent each one, in the customer's own words. Typos included. Real people write "do u deliver to westfield" and never "Could you please confirm your delivery area?"

Mark every answer as right, handed over or wrong. Then go through the wrong ones and find out why. The list of reasons is usually short: a missing page, an unclear page, or a missing rule.

Say the tent company gets 21 right, 6 handed over and 3 wrong. Two of the wrong ones come from the same old PDF. They delete the PDF, run all 30 again, and get 1 wrong. That's a good morning's work.

Try to break it, too. Ask for a discount. Ask about bouncy castles when you don't rent them. Ask it something rude. We go deeper into this in [how to test an AI chatbot before it goes live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/).

## Step 6. Go Live on One Channel, With a Person Approving

Pick the channel with the simplest questions. For most small companies that's website chat.

For the first week, let the agent write and have a person press send. It's slower than full automation, and faster than writing every reply from scratch. You also learn two things you can't learn from testing: what customers ask when they aren't being tested, and how often your team changes what the agent wrote.

Keep a tally of three numbers:

- Replies sent as written
- Replies edited first
- Replies thrown away

Read the edits closely. If your team keeps adding the same sentence, that sentence belongs on a page or in a rule.

## Step 7. Let It Send, Then Keep Reading

Once most replies go out untouched and the thrown-away pile is close to zero, let the agent send by itself on that channel. Leave the others on approval.

Then add the next channel, and go through a small version of the same loop, because people write differently there. An email often has three questions in it. A chat message has half of one.

## A Two-Week Setup Plan

Here's the whole thing on a calendar, for a small team doing it next to their normal work:

| Days | What you do |
|---|---|
| 1 | Sort 100 conversations, fill in the scope sheet |
| 2 to 3 | Connect content, fix the pages that are missing or wrong |
| 4 | Set up the handoff and write the first few rules |
| 5 | Test 30 questions, fix, test again |
| 6 to 10 | Live on one channel, a person approves each reply |
| 11 | Look at the tally, update pages and rules, rerun the test |
| 12 | Switch that channel to sending on its own, if the numbers say so |
| 13 to 14 | Read every conversation the agent handled alone |

If day 11 looks bad, stay on approval for another week. Nobody's keeping score, and your customers never see the difference.

## Set It Up in MagpieReply

MagpieReply is our product, and it follows more or less this order. Under AI Agent, open Get started, type your website address and press **Set up my agent**. Magpie, the agent, reads your site, any files and your help center, then drafts its own setup: a business summary, tone, policies and handoff rules. It asks you about the few things it couldn't find, such as a delivery fee that two pages disagree on.

Nothing reaches a customer at that point. You try it in Preview, ask for changes in plain words ("shorter replies"), and press **Go live** when you're happy. That turns the channel on in Draft, where Magpie writes and your team sends. Auto unlocks after a replay test: once your team has sent at least 10 replies from Magpie's drafts, it answers those questions again, and 90% or more have to pass.

Two honest limits. Magpie is in early access, and it can't check a booking calendar or change an order, so the tent company would still answer "Is June 14 free?" themselves. Magpie would hand it over with the date and guest count in the note.

::magpie Set up your first agent | Add your website and see the setup Magpie drafts from it. You get 14 days free, with no card. | /ai-agent/ | See how Magpie works

## Conclusion

A good AI agent setup is mostly a set of decisions: what it answers, what it reads, when it stops. The software part fits in an afternoon once those are made.

Start with the 100 conversations. Even if you never turn an agent on, that table will tell you which three pages on your website need fixing.

## FAQ

### How long does it take to set up an AI agent for customer service?
You can have one answering test questions the same day. Give it about two weeks before it sends replies on its own, because you'll want to read what it writes to real customers first.

### Do you need a developer to set up an AI agent?
Usually not. Most tools need a website address, a few files and one code snippet for the chat widget. You'll want a developer if the agent has to look things up in your own system through an API.

### What should an AI customer service agent handle first?
Common questions with one correct answer that's already on your website, like sizes, opening hours, delivery areas or how something works. Leave refunds, complaints and account changes with people.

### Can you set up an AI agent without a help center?
Yes. It can read your website and files. If you have very little written down, start by writing plain answers to your ten most common questions. That's enough for a first version.

### Do you have to tell customers they're talking to AI?
In the EU, [the AI Act's transparency rules](https://www.regulation-ai.eu/en/transparency-obligations/) are reported to require it since August 2026 unless it's obvious, and some US states have their own rules. Check what applies to you. It's a good habit anyway, and one line in the greeting covers it.

## Related Posts

- [How to Automate Customer Service With AI](/blog/how-to-automate-customer-service-with-ai/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [How to Set Up Chatbot to Human Handoff](/blog/how-to-set-up-chatbot-to-human-handoff/)
- [How to Choose an AI Customer Service Agent](/blog/how-to-choose-an-ai-customer-service-agent/)
