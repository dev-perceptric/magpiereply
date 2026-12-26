---
title: How to Improve an AI Agent's Resolution Rate
desc: Improve your AI agent's resolution rate by sorting the chats it didn't solve into five reasons and fixing the biggest one first, with worked numbers.
keyword: how to improve an ai agent's resolution rate
kind: guide
topic: 61
group: Keep AI answers accurate
published: 2027-01-02T08:40-05:00
checked: 2026-12-26
---
You can raise an AI agent's resolution rate in five minutes. Hide the "talk to a person" button, tell the bot to keep trying, and count every chat where the customer went silent as solved. The number goes up by Friday.

You've also made your support worse, of course. That's the odd thing about this metric. It's easy to improve on paper, and the easy ways all hurt.

There is a real way to do it, and it's less mysterious than it sounds. You look at the chats your AI didn't solve, find out why, and fix the reason that comes up most.

::answer
To improve an AI agent's resolution rate, sort a month of unsolved chats by reason, then fix the biggest one first. Often that's missing or unclear content. After that come lookups the AI can't do, handoff rules that are too nervous, and questions it misunderstood.

- Agree on what "resolved" means, and check it against customers who come back within a week.
- Leave out chats that should always go to a person.
- Change one thing at a time, so you know what worked.
::end

## What Is an AI Agent's Resolution Rate?

It's the share of conversations the AI finished without a person.

**Resolution rate = chats the AI solved alone ÷ chats the AI took part in × 100**

Say an online plant shop has 400 chats a month where the AI replied, and 180 of them never needed a human. That's 180 ÷ 400, so 45%.

The formula is easy. The word "solved" is where it gets slippery, because it could mean any of these:

- The customer said "thanks, that worked".
- The customer didn't reply again.
- The AI sent an answer and the chat was closed after a day.

Someone who got a perfect answer and someone who gave up in annoyance look identical in the second and third versions. So before you compare your number with anyone else's, find out how it's counted.

That goes for the figures on vendor websites, too. [Fin](https://fin.ai/) reports a 76% average, [Help Scout](https://www.helpscout.com/) 73% and [Tidio](https://www.tidio.com/) 75%. Those are each company's own count of its own customers. They're worth knowing, but a plant shop where half the messages are "my fern arrived dead" won't look like the average of anything.

## Step 1. Get a Number You Can Trust

Take the AI's "resolved" chats from last month and check two things.

**Did they come back?** Look for the same customer writing again within seven days about the same thing. If 27 of the plant shop's 180 solved chats came back, then 153 were really solved, and the honest rate is 38%.

**Were they right?** Read 20 of them. An AI that confidently tells people to water a cactus every day will have a great resolution rate and a lot of dead cacti.

Write down all three figures together: resolution rate, come-back rate, and mistakes in your sample. From here on, an improvement only counts if the first goes up while the other two stay put.

For the rest of this article we'll use the plain 45%, to keep the math readable.

## Step 2. Sort the Unsolved Chats by Reason

This is the step that does the work. Go through the chats that ended up with a person and give each one a single reason. You don't need all of them. Around 100 is plenty to see the pattern.

Here's how the plant shop's 220 unsolved chats split:

| Reason | Chats | Can you fix it? |
|---|---|---|
| The answer wasn't in the content | 88 | Yes, this week |
| It needed the customer's own order or account | 62 | Partly, with a lookup |
| The customer asked for a person | 34 | A little |
| It's meant to go to a person (refunds, dead plants) | 26 | No, and that's fine |
| The AI misunderstood | 10 | Yes |
| **Total** | **220** | |

People usually expect the last row to be the big one. "The AI isn't smart enough" is the natural suspicion, and it's a comfortable one, because the fix is to buy a different AI. In this case it's 10 chats out of 220.

One more thing to notice: 26 chats were never supposed to be solved by AI. Take them out and the shop is at 180 out of 374, or 48%. That's a fairer target to work on, since it only includes chats the AI had a chance with.

## Step 3. Write the Missing Answers

Take the 88 chats with no answer and group them by question. You'll nearly always get a steep list: a few topics with a lot of chats, then a long tail of oddities.

| Question | Chats |
|---|---|
| Which plants are safe for cats? | 21 |
| Can you deliver on a specific day? | 14 |
| What do I do when leaves turn yellow? | 11 |
| Do you deliver to flats with no lift? | 6 |
| Everything else | 36 |

Four short pages would cover 52 of the 88. That's an afternoon of writing.

Write each page the way people ask. If customers write "is this ok with cats", put "cats" in the heading, even if your botanist would prefer "pet toxicity". And answer in the first line, with the conditions right behind it.

Will the AI then solve all 52? No. Some of those people will have a follow-up, and some will want a person anyway. If it solves three out of four, that's 39 more chats, and the shop goes from 180 to 219 solved. That's 55%, up from 45%, without touching the AI at all.

If you need help with the writing part, we've covered [how to write a help article](/blog/how-to-write-a-help-article/) separately.

## Step 4. Give It Access to the Facts It's Missing

"Where's my order?" can't be answered from a help page, however good the page is. The 62 chats in the second row need a lookup.

You've got three options, from cheapest to best:

1. **Tell customers where to look.** "Your tracking link is in the email with the subject 'Your plants are on the way'" solves more of these than you'd think.
2. **Collect the details, then hand over.** The chat still goes to a person, but it arrives with an order number and email, and takes one minute where it used to take five. Your resolution rate won't move. Your team's day will.
3. **Connect the AI to the system** that has the answer, read-only. This is what raises the rate, if your tool supports the app you use.

Check that last part before you plan around it. MagpieReply, for example, can read Stripe payments and Linear issues in early access. Shopify order lookups aren't here yet, so for a store whose chats are mostly about orders, we'd be the wrong tool today.

## Step 5. Loosen the Handoff Rules That Are Too Nervous

When teams first launch, they add rules for everything. Mentions "refund"? Hand over. Mentions "problem"? Hand over. That's sensible in week one. By month three it means someone asking "what's your refund policy?" gets a human to paste a link.

Read the chats in the "asked for a person" and "meant to go to a person" rows, and look for these:

- **A keyword rule that's too wide.** "Refund" the question is different from "I want a refund".
- **A bot that offers a person too early.** If every reply ends with "or would you like to talk to our team?", people will say yes.
- **A stiff first message.** "I am a virtual assistant. Please describe your issue." Half the people asking for a human are reacting to that line.

Loosen one rule at a time, and watch the come-back rate for a week after each. If it rises, put the rule back.

What you shouldn't do is make it harder to reach a person. If someone asks twice, they get one. The chats you'd win by blocking them are the ones that turn into one-star reviews.

## Step 6. Teach It to Ask Before It Answers

Now for the 10 misunderstandings. Read them and you'll find that many weren't really the AI's fault. "It's not working" isn't a question anyone could answer.

A person would ask something back. Your AI should do the same, and most do it only if you tell them:

::copy Instruction for unclear questions
If a question could mean two or more things, ask one short question before you answer. Offer the likely options.

Example: a customer writes "it arrived broken".
Ask: "I'm sorry about that! Is it the pot or the plant that's damaged?"

Ask at most one question at a time. After two, if it's still unclear, hand the chat to a person.
::end

If misunderstandings really are your biggest row, that's when it makes sense to look at a stronger model or a different tool. You'll have the evidence, and you'll know which 40 chats to test it on.

## Step 7. Repeat It Every Month

Your shop changes, so the list does too. In December everyone asks about delivery dates. In July it's about plants dying while people are on holiday.

::checklist Once a month, about two hours
- Write down resolution rate, come-back rate and mistakes in a sample of 20
- Sort 100 unsolved chats into the five reasons
- Pick the biggest reason you can fix
- Make one change, or one group of new pages
- Compare in four weeks
::end

Expect the gains to shrink. The first round might bring ten points, the next one three. At some point you'll be looking at a list of strange, one-off questions, and that's a good place to stop. Those belong with people. Spend the two hours on something else.

## See What Magpie Didn't Solve

In MagpieReply, the report for Magpie (our AI agent, in early access) shows the chats it solved alone, the ones it handed off and the reason for each, plus the ones that were reopened. So step 2 is mostly done when you open the page. "Not in your sources" is its own row, and each handoff note says what was missing, which makes a decent to-do list for your help center.

One of our choices keeps the rate lower than it could be. If a claim in a reply isn't backed by your sources, Magpie doesn't send it, and a person gets the chat. We'd rather give you 50% that's right than 60% you have to apologize for. If you'd make the other trade, you should know that before you pick us.

::magpie See why a reply was held | Each unsupported claim is named, so you know which page to write next. | /features/fact-check/ | See the fact check

## Conclusion

Get an honest number, sort what went wrong, and start with the content, because that's where the plant shop found ten points in an afternoon. The settings and the model come after.

And if somebody asks why you're not at 76% like the website says, you can now ask them how they're counting.

## FAQ

### What is a good resolution rate for an AI agent?
It depends on what your customers ask. A business with simple, repeated questions will sit far above one where most chats are complaints or about a single person's order, and both can be doing well. Your own number from last month is the best thing to compare with.

### What's the difference between resolution rate and deflection rate?
Deflection counts people who didn't reach your team, including those who gave up. Resolution is supposed to count people who got their answer. Tools use the two words loosely, so read the definition in yours.

### Why did my resolution rate drop?
Look for something that changed: a new product, a price update, a seasonal question or an edited page. A drop is usually one new topic your content doesn't cover yet.

### Does a higher resolution rate cost more?
It can. Some tools charge for each resolution, so solving more raises the bill. We've worked through the numbers in [How to Compare Per-Resolution and Per-Conversation Pricing](/blog/how-to-compare-per-resolution-and-per-conversation-pricing/).

### How long does it take to see an improvement?
New pages can start working as soon as your AI has read them. Give each change three or four weeks before you judge it, so a busy or quiet week doesn't fool you.

## Related Posts

- [How to Write a Help Article](/blog/how-to-write-a-help-article/)
- [How to Structure a Knowledge Base for AI](/blog/how-to-structure-a-knowledge-base-for-ai/)
- [How to Fact-Check AI Customer Service Replies](/blog/how-to-fact-check-ai-customer-service-replies/)
- [How to Compare Per-Resolution and Per-Conversation Pricing](/blog/how-to-compare-per-resolution-and-per-conversation-pricing/)
- [How to Measure Customer Service Performance](/blog/how-to-measure-customer-service-performance/)
