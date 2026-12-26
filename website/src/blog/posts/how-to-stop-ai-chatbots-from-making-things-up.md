---
title: How to Stop AI Chatbots From Making Things Up
desc: AI chatbots make things up when they answer without a source. Here are 6 ways to stop it, with a worked example, a test you can run and what to do after a slip.
keyword: how to stop ai chatbots from making things up
kind: guide
topic: 57
group: Keep AI answers accurate
published: 2026-12-31T11:20-05:00
checked: 2026-12-26
---
In 2022, Jake Moffatt asked Air Canada's chatbot about bereavement fares. The chatbot said he could book now and claim the discount later. That wasn't the policy. Air Canada refused the refund, the case went to a tribunal, and in February 2024 [the airline was ordered to pay up](https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-february/bc-tribunal-confirms-companies-remain-liable-information-provided-ai-chatbot/).

Air Canada argued that the chatbot was responsible for its own words. The tribunal didn't buy it. If your bot says it, you said it.

So before you let AI talk to customers, you need to know why it makes things up, and what you can put in place to stop it. This guide covers both.

::answer
To stop an AI chatbot from making things up, let it answer only from sources you control, and check every reply against those sources before it goes out. When the sources don't have the answer, the bot should pass the chat to a person.

- Fix the gaps and contradictions in your help content first. Most wrong answers start there.
- Keep prices, refunds and legal questions on a short leash.
- Test with real past questions before customers see it.
::end

## Why Do AI Chatbots Make Things Up?

A language model predicts the next likely words. It's very good at sounding right, and "sounding right" and "being right" are the same thing most of the time. The trouble is the rest of the time, because the wrong answer comes out in the same confident tone.

In customer service, made-up answers usually come from one of four places:

- **Nothing to read.** The customer asks about shipping to Norway, and your help center never mentions Norway. The model fills the gap with what most stores do.
- **Two sources that disagree.** Your FAQ says 30 days for returns and an old blog post says 14. The bot picks one.
- **A question that needs live data.** "Where's my order?" can't be answered from a help article. A bot without access to the order can only guess.
- **Pressure to be helpful.** If the instructions say "always resolve the customer's issue", the model will try, even when it has nothing to go on.

Notice that three of the four are about what you gave the bot. That's good news, because you can fix those this week.

## 1. Give the Chatbot Sources and Nothing Else

The first step is to make the bot look things up before it answers. This is usually called grounding, or retrieval: the system searches your help articles, website and files, pulls out the relevant passages, and the model writes its reply from those.

Without it, the model answers from its training data, which knows a lot about how refunds work in general and nothing about how yours work.

When you set this up, be picky about what goes in:

- Your help center and policy pages: yes.
- Product pages with current prices: yes, if the tool re-reads them often.
- Old blog posts, press releases, last year's sale page: leave them out.
- Internal docs: only if you'd be fine with a customer reading them.

## 2. Fix the Content the Chatbot Reads

Here's a worked example. Say you run a small furniture store, and your returns page says this:

> We want you to love your purchase! If something isn't right, get in touch and our team will do its best to help.

It's a friendly paragraph. It's also useless to a bot, because it doesn't say anything. A customer who asks "Can I return a sofa after three weeks?" will get either a vague reply or an invented one.

Now the same page, rewritten:

> You can return furniture within 30 days of delivery if it's unused and in its original packaging. Collection costs $49, taken from your refund. Mattresses and made-to-order pieces can't be returned unless they arrive damaged.

Same policy, but now there's a number, a cost and an exception. The bot can answer the sofa question in one line and be right.

Go through your ten most common questions and check that each one has a page with an answer that plain. It's boring work, and nothing else on this list helps as much.

## 3. Tell It What to Do When It Doesn't Know

People write long instructions about tone and forget to say what happens when the answer isn't there. Give the bot a way out, and make it a good one.

::copy Instruction for missing answers
Only answer using the sources provided. If the sources don't contain the answer, or they disagree, don't guess and don't answer in general terms. Say that you want to get this right, ask for anything the team will need (order number, email, a photo), and hand the conversation to a person with a short note.
::end

Instructions help, but they're requests, and a model can ignore a request. That's why you also need the next step.

## 4. Check Every Reply Before It's Sent

The strongest protection is a separate check that runs after the reply is written and before the customer sees it. A second model reads the draft, splits it into claims, and looks for each claim in the sources.

Back to the sofa. The customer asks: "Can I return a sofa after three weeks, and can you pick it up on Saturday?" The bot drafts:

> Yes, you can return it within 30 days of delivery. Collection is $49, and we can pick it up this Saturday.

The check goes claim by claim:

| Claim in the draft | Found in the sources? |
|---|---|
| Returns within 30 days of delivery | Yes, returns page |
| Collection costs $49 | Yes, returns page |
| Pickup this Saturday | No |

One claim fails, so the reply doesn't go out. A person gets the chat, books the pickup and answers the whole thing. The customer waits a bit longer and nobody shows up to an empty driveway on Saturday.

Why use a second check and not ask the same model "are you sure?" Because a model grading its own homework tends to be too nice. A separate pass, with only the sources and the draft in front of it, has a narrower job.

## 5. Keep Some Topics for People

Some answers are expensive when they're wrong. For those, I'd have the bot collect the details and stop there, at least for the first few months:

- Refunds, credits and exceptions to policy
- Legal, medical or safety questions
- Cancellations and contract terms
- Anything where the customer is already angry

You can loosen this later. It's much easier to hand a bot one more topic than to take one back after it promised somebody a refund.

## 6. Test It on Questions You've Already Answered

You have a perfect test set sitting in your inbox. Take 30 to 50 past conversations and run the customer's question through the bot. Then compare its answer with what your team said.

Mark each one:

- **Right:** the facts match, even if the wording doesn't.
- **Handed off:** it said it didn't know. This is fine, and often it's the best outcome.
- **Wrong:** a fact is wrong or invented.

Say you test 50 and get 36 right, 11 handed off and 3 wrong. It's tempting to look at the 36. Look at the 3. Open each one, find the page that caused it, fix the page, and run the test again. Three wrong in 50 sounds small, until you do 1,000 conversations a month and it's 60 customers with bad information.

Slip in a few trick questions too. Ask about a product you don't sell, a discount that doesn't exist, or a country you don't ship to. A good bot says no.

## What to Do When the Chatbot Gets One Wrong

It'll happen at some point. When it does:

1. **Contact the customer first.** Correct the answer, and if they acted on it, honor what the bot said where you reasonably can. It's usually cheaper than the argument.
2. **Find the source.** Look at what the bot read for that reply. You'll nearly always find a missing page or an old one.
3. **Fix the page, not the reply.** Correcting one answer helps one customer. Correcting the page helps everybody who asks next.
4. **Add the question to your test set,** so the same mistake can't come back without you noticing.

## Stop Made-Up Answers With MagpieReply

We built MagpieReply around this problem, so I'm biased here, but this is how it works. Magpie, the AI agent, reads your website, help articles and files, and lists the sources under every reply. Before a chat or email reply goes out, a second model checks its claims against those sources. If something isn't backed up, a person gets the chat with a note about what's missing.

You also start in Draft mode, where Magpie writes and your team sends. Auto mode stays locked until your team has sent at least 10 of those drafts and Magpie scores 90% or better when it answers the same questions again.

It won't fix a help center that's wrong. If your page says 14 days and your policy is 30, Magpie will confidently tell people 14, with a link. Step 2 is still yours.

::magpie See how the fact check works | Every claim is checked against your own pages before a customer sees it. | /features/fact-check/ | See the fact check

## Conclusion

AI chatbots make things up when they're asked to answer without something to answer from. Give yours clear sources, a second check and an easy way to say "let me get someone", and most of the problem goes away.

If you only do one thing today, open your returns or pricing page and read it as a stranger. If you can't find the number, neither can the bot.

## FAQ

### Can you stop an AI chatbot from hallucinating completely?
No. You can make it rare, and you can catch most of what's left with a check before sending. That's why it also helps to keep high-stakes topics with people.

### Is a business responsible for what its chatbot says?
In Moffatt v. Air Canada, the tribunal said yes: the company is responsible for all the information on its website, whether it comes from a page or a chatbot. That's one Canadian ruling, so ask a lawyer about your own country, but it's a sensible thing to assume.

### Does a better AI model fix made-up answers?
It helps a little. A stronger model follows instructions better and spots contradictions more often, but it still can't know your return policy unless you tell it.

### How often should you check a chatbot's answers?
Read a sample every week at first, about 20 conversations. Once the wrong ones dry up, every two weeks is usually enough, plus a fresh test whenever you change a price or a policy.

## Related Posts

- [How to Fact-Check AI Customer Service Replies](/blog/how-to-fact-check-ai-customer-service-replies/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [How to Structure a Knowledge Base for AI](/blog/how-to-structure-a-knowledge-base-for-ai/)
- [Best AI Agents That Check Their Answers Before Replying](/blog/best-ai-agents-that-check-their-answers-before-replying/)
- [How to Set Up Chatbot to Human Handoff](/blog/how-to-set-up-chatbot-to-human-handoff/)
