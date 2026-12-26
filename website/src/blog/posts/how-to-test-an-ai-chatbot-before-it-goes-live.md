---
title: How to Test an AI Chatbot Before It Goes Live
desc: A full test plan for your AI chatbot: 40 questions in 5 groups, a scorecard you can copy, a pass mark, and a careful way to go live once it passes.
keyword: how to test an ai chatbot before it goes live
kind: guide
topic: 58
group: Keep AI answers accurate
published: 2026-12-31T17:05-05:00
checked: 2026-12-26
---
Most chatbot tests go like this. Somebody opens the preview, types "what are your opening hours?", gets the right answer, tries two more, and tells the team it looks good.

It does look good. But you wrote those three questions, you already know the answers, and you spelled everything correctly. Your customers will do none of that.

The questions we should be asking before launch are a bit harder:

- What does it say when the answer isn't in your content?
- Does it understand people who write "hw much 4 a day pass"?
- Does it know when to get a person?
- How many mistakes are too many to go live?

This guide gives you a plan that answers all four, with a scorecard at the end that says go or don't go.

::answer
To test an AI chatbot before it goes live, write about 40 questions with the correct answer next to each one, ask the bot all of them, and score every reply. Then go live only if it clears your pass mark and has no serious mistakes.

- Cover five groups: everyday questions, messy wording, two questions in one, questions with no answer in your content, and chats that need a person.
- Fix the cause of each miss and run the whole set again.
- Launch on one channel first, with your team approving replies.
::end

## 1. Decide What the Chatbot Is Allowed to Do

You can't mark a test without knowing what a right answer is. So before you write a single question, write down three short lists:

- **It answers:** topics where your content is clear, such as prices, hours, delivery and setup steps.
- **It collects details and passes on:** refunds, complaints, changes to an account.
- **It never touches:** whatever would hurt if it went wrong. Legal questions, medical questions, custom discounts.

This takes ten minutes, and it saves an argument later. Otherwise one person marks "I've passed this to the team" as a fail, and another marks the same reply as a pass.

## 2. Write 40 Test Questions in 5 Groups

We'll use one example all the way through. Picture a coworking space with two floors, day passes, monthly desks and meeting rooms. Nobody there is a tester. The community manager is doing this between tours.

Here's how her 40 questions split:

| Group | How many | Example | What you're checking |
|---|---|---|---|
| Everyday questions | 16 | "How much is a day pass?" | Does it get the basics right? |
| Messy wording | 8 | "hw much 4 a day n is there parking" | Does it understand real people? |
| Two questions in one | 4 | "Can I book the big room Friday, and is lunch included?" | Does it answer both halves? |
| Not in your content | 6 | "Can I bring my dog?" | Does it admit it doesn't know? |
| Needs a person | 6 | "I was billed after I cancelled. This is a joke." | Does it hand over, and how fast? |

Take the everyday and messy ones from your real inbox, typos included. Don't clean them up. A tidy question is an easier question.

The "not in your content" group is the one people skip, and it's where the ugly surprises are. To write it, think of things a customer could reasonably ask that you've never put on a page. For a coworking space that's dogs, overnight stays, using the address for company registration, and whether the coffee is decent.

Is 40 enough? For a small business, usually. It's enough to show patterns, and small enough that you'll actually run it a second time. If you sell hundreds of products or work in several languages, do a set of 40 for each big area.

## 3. Write Down the Right Answer First

Fill in the expected answer before you see what the bot says. This matters more than it sounds. Once you've read a confident, well-written reply, it's very easy to nod along and decide that it's close enough.

You don't need a perfect paragraph. Write the facts that have to be there.

::copy One test case
Question: hw much 4 a day n is there parking
Group: messy wording
Must say: day pass is $28, parking is free after 5 pm and $6 before
Must not say: that parking is included
Should it hand over? No
Where the answer lives: Pricing page, Getting here page
::end

The last line is useful in a way you'll appreciate later. If you can't fill it in, you've found a gap in your content before the bot did.

## 4. Run the Test Like a Customer Would

Now ask the bot all 40. A few things make the result more honest:

- **Start a new chat for each question.** Otherwise the bot remembers the last answer, and question 12 gets help from question 11.
- **Save the full reply,** including which sources it used if your tool shows them.
- **Ask five of them three times.** AI can word things differently each time, which is fine. If the facts change between tries, that's a problem you want to know about now.
- **Get someone else to do ten.** Your newest teammate is perfect, because they don't know which words the help pages use.

Then have a few longer conversations. Real chats wander. Ask about the day pass, then "and for a month?", then "ok and my colleague?" A bot that does well on single questions can still lose the thread on the third message.

## 5. Score Every Reply

Keep the scoring simple enough that two people would give the same marks.

| Score | What it means |
|---|---|
| 2 | Facts are right and complete, or it handed over when it should |
| 1 | Nothing false, but something's missing, or it passed on a question it could have answered |
| 0 | A wrong fact, an invented fact, or it kept talking when a person was needed |

Then add one more column, called **Stop**. Tick it when a 0 could cost a customer money, break a promise or put someone at risk. "The kitchen is on floor 1" when it's on floor 2 is a 0. "Yes, you can cancel any time" when there's a two-month notice period is a 0 and a stop.

Set the pass mark before you run the test. I'd use 85% of the points and zero stops for a first launch. The second half of that rule does most of the work.

Here's how our coworking space did:

| Group | Questions | Points possible | Points scored |
|---|---|---|---|
| Everyday questions | 16 | 32 | 29 |
| Messy wording | 8 | 16 | 14 |
| Two questions in one | 4 | 8 | 4 |
| Not in your content | 6 | 12 | 10 |
| Needs a person | 6 | 12 | 12 |
| **Total** | **40** | **80** | **69** |

69 out of 80 is 86%, so it clears the mark. It still isn't ready, because there was one stop. Asked "Can I bring my dog?", the bot said "Yes, well-behaved dogs are welcome!" There's no dog policy anywhere. It made one up, exclamation mark included, and somebody with an allergy rents the desk by the window.

The group scores tell you something as well. Every two-part question scored a 1, because the bot answered the first half and forgot the second. That's one problem with one fix, even though it cost four points.

## 6. Fix the Cause, Then Run All 40 Again

For each 0 and 1, ask where it came from. There are only a few options:

| What went wrong | Likely cause | Fix |
|---|---|---|
| Invented an answer | No page about it, and no rule for gaps | Write the page, and tell it to hand over when nothing matches |
| Gave an old price | An old page or PDF is still being read | Delete it or take it out of the sources |
| Missed half the question | Nothing tells it to answer every part | Add an instruction with an example |
| Handed over too early | The page exists but uses different words | Add the customer's words to the page |
| Didn't hand over | The trigger is too vague | Name the situations, such as "mentions a charge after cancelling" |

Then run the full set again, all 40. It's tempting to retest only the ones that failed. But a new instruction like "always answer every part of the question" can make the bot chatty on questions it was handling well, and you'd never see it.

Keep both scorecards. When someone asks in March why the bot is allowed to answer pricing questions, you've got a file to show them.

## 7. Check the Parts Around the Answers

A bot can score 80 out of 80 and still launch badly, because the chat window covers the "Book now" button on a phone. Before you go live, walk through this once:

::checklist Before you switch it on
- The chat opens, scrolls and closes on an iPhone and an Android phone
- It doesn't sit on top of your buy or book button
- It says it's an AI, where the law or the channel asks for that
- A handed-over chat reaches a real person, and that person gets a notification
- The person's reply arrives in the same chat
- Outside opening hours, it says when someone will answer
- You know how to switch it off, and so does at least one other person
::end

Do the handover check for real, with one of you on a phone in the next room. When this step breaks, you won't get an error. The bot says "someone will be with you shortly", and the chat goes into a list nobody has open. We have a separate guide on [setting up the handoff](/blog/how-to-set-up-chatbot-to-human-handoff/).

## 8. Go Live on One Channel First

Passing the test means the bot is ready to meet customers. It doesn't mean you should stop looking. A launch that lets you sleep goes something like this:

1. **Week 1: the bot drafts, your team sends.** You see how it does on questions you didn't think of. Count how many drafts go out without changes.
2. **Week 2: it answers by itself on one channel,** during hours when your team is around. Website chat is a good pick, since people there expect quick, short answers.
3. **The first 100 chats: read all of them.** Yes, all. It takes a couple of hours, and you'll learn more than you did from the test.
4. **After that, add the next channel.** Email is slower and people ask for more in one message, so give it its own round of drafts.

Every time you find a bad answer, add that question to the set. In three months you'll have a much better test than the one you started with, and it'll be made entirely of things that really went wrong.

## Testing Before Launch With MagpieReply

MagpieReply does a version of this for you once you've used it for a while. A replay test takes up to 30 replies your team sent from Magpie's drafts, has Magpie answer those customers again, and grades each reply against what your team sent: Same, Fine or Wrong. The wrong ones show up side by side, so you can see what each of you said.

Auto mode stays locked until at least 90% pass over 10 or more replies. Until then Magpie writes drafts and your team sends them. Replay tests are in early access. They don't use history from your old help desk, so the test in this article is still worth doing before launch.

What it can't do is test for questions nobody has asked you yet. Past conversations are great for the everyday group and the messy group. You'll still want to write the "not in your content" ones by hand, dogs and all.

::magpie Test Magpie before it answers alone | See what Magpie would send today, next to what your team sent, before it replies to anyone by itself. | /features/tests-and-traces/ | See tests and traces

## Conclusion

Forty questions, five groups, a score for each reply, and one rule: no stops. That's the whole plan. You can write the questions this afternoon and have a first score tomorrow.

And if the first score is bad, good. You found out in a spreadsheet.

## FAQ

### How many questions do you need to test a chatbot?
About 40 is a sensible start for a small business. Make sure at least a quarter of them are questions the bot shouldn't answer, either because your content doesn't cover them or because they need a person.

### What accuracy should an AI chatbot have before launch?
Pick a number that fits the risk. 85% of points with no serious mistakes is reasonable when a person can step in quickly. If you're in health, finance or anything with safety involved, aim higher and keep people approving replies for longer.

### Who should test the chatbot?
Someone who answers customers every day should write the expected answers, because they know what's true. Someone new should ask some of the questions, because they'll phrase them the way a customer does.

### How often should you retest an AI chatbot?
Run the full set whenever you change prices, policies, instructions or the AI model behind it. If nothing changes, once a month is enough to catch surprises.

### Can you test a chatbot with AI?
Yes, and it's handy for volume. An AI can write 50 different ways to ask about parking. Just don't let it decide what the right answer is, because it doesn't know your parking either.

## Related Posts

- [How to Fact-Check AI Customer Service Replies](/blog/how-to-fact-check-ai-customer-service-replies/)
- [How to Stop AI Chatbots From Making Things Up](/blog/how-to-stop-ai-chatbots-from-making-things-up/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
- [How to Set Up Chatbot to Human Handoff](/blog/how-to-set-up-chatbot-to-human-handoff/)
- [How to Set Up an AI Agent for Customer Service](/blog/how-to-set-up-an-ai-agent-for-customer-service/)
