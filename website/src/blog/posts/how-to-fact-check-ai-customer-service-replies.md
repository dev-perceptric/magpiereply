---
title: How to Fact-Check AI Customer Service Replies
desc: Learn how to fact-check AI customer service replies by hand in two minutes, how to set up an automatic check, and how to tell if that check is any good.
keyword: how to fact-check ai customer service replies
kind: guide
topic: 59
group: Keep AI answers accurate
published: 2027-01-15T10:40-05:00
checked: 2026-12-26
---
Here's a reply an AI agent might write for a campsite:

> Hi Rosa! Yes, you can arrive at 9 pm. The gate code is on your booking email. Dogs are welcome for $5 a night, and there's a shop on site if you need anything.

It's friendly, it's short, and it answers the question. Would you press send?

You can't know yet. There are at least five facts in there, and reading it again won't tell you which ones are true. An AI reply gives you none of the small signs a nervous new colleague would, like "I think" or "let me check". Everything arrives with the same calm.

So you need a method that doesn't depend on how the reply sounds. Below is one you can do by hand, a way to automate it, and a test to find out whether your automatic check really works.

::answer
To fact-check an AI customer service reply, split it into single claims, find each claim in a source you trust, and check that the source is current and says the same thing under the same conditions. Anything you can't find gets removed or goes to a person.

- By hand, start with numbers, dates, promises and the word "yes".
- For volume, have a second AI model compare each reply with its sources before it's sent.
- Read a small sample every week anyway, because the check can be wrong too.
::end

## What Counts as a Claim?

A claim is anything the customer could later hold you to. If they could write back "but you told me...", it's a claim.

That's a wider net than people expect. Let's take Rosa's reply apart:

1. Guests can arrive at 9 pm.
2. The gate code is in the booking email.
3. Dogs are allowed.
4. Dogs cost $5 a night.
5. There's a shop on site.

"Hi Rosa!" isn't a claim. Neither is "if you need anything". You can skip greetings, apologies and offers to help, which leaves less to check than it first looks.

Watch out for the small ones that hide in friendly sentences. "You'll get your refund soon" is a claim. So is "that's no problem at all", if the customer just asked for an exception.

## How to Fact-Check a Reply by Hand

This takes about two minutes once you've done a few. Open the reply on one side and your source on the other.

### Step 1. Mark the risky words

Go through and mark every number, date, price, place, "yes", "no", "always" and "free". That's where wrong answers do damage. If you only have thirty seconds, check these and nothing else.

### Step 2. Find each claim in a source

A source is a page, policy or record that you'd accept in an argument with a customer. Your terms page counts. A teammate saying "I'm pretty sure it's five dollars" doesn't, and neither does another AI reply from last week.

### Step 3. Give each claim one of four labels

| Label | What it means | What you do |
|---|---|---|
| Supported | The source says the same thing | Keep it |
| Contradicted | The source says something else | Correct it, then find out where the wrong fact came from |
| Not found | No source mentions it | Take it out or ask someone who knows |
| Half true | The source agrees, but adds a condition | Add the condition |

It's tempting to stop at true and false. In customer service, "half true" is the one that gets you. Everything in the reply is on your website, and the customer still ends up in the wrong place.

### Step 4. Check the source itself

Is that page current? Look at the date. If two pages disagree, the reply isn't the problem anymore, and correcting it won't help the next person who asks.

Here's how Rosa's reply comes out:

| Claim | What the source says | Label |
|---|---|---|
| Arrive at 9 pm | "Check-in until 10 pm, June to August. Until 7 pm the rest of the year." Rosa is coming in October | Half true |
| Gate code in the booking email | Confirmed in the email template | Supported |
| Dogs allowed | "Dogs welcome on tent pitches. No dogs in cabins." Rosa booked a cabin | Half true |
| $5 a night | Price list for this year says $7 | Contradicted |
| Shop on site | Only an old blog post mentions it. The site manager says it closed two years ago | Contradicted |

One claim out of five holds up. Send that reply and Rosa arrives in the dark, with a dog, at a cabin that doesn't take dogs, looking for a shop.

And notice how each mistake happened. The bot didn't invent anything. It read real pages, and missed the season, the pitch type, the year and the age of a blog post. That's why "the AI uses our website" is a good start and a bad finish.

## Which Replies Should You Check?

If your team approves every AI draft before it goes out, check them all, with the two-minute method. Once the AI sends replies by itself, you can't read everything, so be picky.

I'd split it like this:

- **Always, before sending:** refunds, prices you quote for the first time, legal or safety questions, anything for your biggest customers.
- **A weekly sample:** 20 random replies from everything the AI sent. Random is important. If you pick, you'll pick the interesting ones.
- **After a change:** the first 10 replies on any topic whose page you edited this week.
- **When a customer pushes back:** any chat where somebody writes "are you sure?" or "that's not what it says on your site". They've done the checking for you.

A sample of 20 won't give you a precise error rate. With 20 replies and one mistake, your real rate could be well above or below 5%. What it does give you is a steady supply of specific mistakes to fix, which is more useful than a percentage anyway.

Take turns doing it. When the same person reviews every week, they stop seeing the mistakes they've gotten used to.

## How to Fact-Check AI Replies Automatically

Two minutes a reply is fine for 10 replies a day. At 200 a day, that's almost seven hours, and you've hired someone to read.

An automatic check does the same job with a second model. It sits between writing and sending:

1. The AI agent searches your content and writes a reply.
2. The reply and the passages it used go to a second model.
3. The second model lists the claims and looks for each one in the passages.
4. If all of them are supported, the reply goes out.
5. If one isn't, the reply is held and a person gets it, with the failed claim named.

If you're building this yourself, the instructions for the checker matter a lot. Here's a starting point:

::copy Instructions for a reply checker
You check customer service replies. You get a draft reply and the source passages it was based on.

List every factual claim in the draft. A claim is anything the customer could later hold us to, including prices, dates, times, conditions and promises.

For each claim, answer with one label:
- SUPPORTED: a passage states it. Quote the passage.
- CONDITION MISSING: a passage states it, but with a limit the draft leaves out.
- CONTRADICTED: a passage says something different.
- NOT FOUND: no passage mentions it.

Use only the passages. Don't use general knowledge, even if you're sure. If anything is not SUPPORTED, the result is HOLD. Don't rewrite the draft.
::end

Asking for the quote is a small detail that helps. It's harder to wave something through when you have to point at the sentence. And "don't rewrite the draft" keeps the job narrow. A checker that also fixes things starts writing new claims, and then who's checking those?

## How to Test the Fact Checker

An automatic check can fail in two directions, and you want to know about both:

- **It lets a wrong claim through.** Customers get bad information.
- **It holds a reply that was fine.** Your team gets chats they didn't need to see, and after a week they start approving them without reading.

You can measure both in about an hour. Take 20 good replies, and plant one mistake in 10 of them. Change a price. Drop a condition. Swap "business days" for "days". Then run all 20.

Say it catches 8 of the 10 planted mistakes, and also holds 1 of the 10 clean replies. That's a decent checker with a blind spot, so look at the 2 it missed. If both were missing conditions, which is common, your checker is comparing facts and ignoring the small print. You'd fix it in the instructions, or by keeping topics with a lot of small print for people.

There's one thing this kind of check will never catch: a wrong source. If your price list says $5 and the real price is $7, the reply matches perfectly. The checker compares the reply to your content. Only you can compare your content to real life.

## What to Do With the Mistakes You Find

Keep a small log. Four columns are enough: the wrong claim, the page it came from, the label, and what you changed.

After a month, sort it by page. It's rarely spread out evenly. In our campsite's case you'd probably find the same two pages behind most of it, the seasonal opening times and the old blog. Fix those two and the check gets quieter all by itself.

If a wrong reply already went out, write to the customer first and do the log second:

::copy Correcting a wrong answer
Hi Rosa,

I need to correct something we told you earlier. In October, check-in closes at 7 pm, and dogs can stay on tent pitches but not in the cabins.

I'm sorry about the mix-up. I can move you to a pitch, or cancel the booking with a full refund. Which would you like?
::end

Short, specific, and it offers a way out. You don't need to explain that an AI wrote the first one, unless they ask.

## Automatic Fact Checks in MagpieReply

This is the part of MagpieReply we care about most, so it's switched on from the start. When Magpie writes a chat or email reply, a second model reads it against the sources Magpie used. A claim that isn't there gets named. In Draft mode, your teammate sees it beside the draft and fixes it. In Auto mode, the reply isn't sent, and a person gets the chat with a note.

It adds about half a second. Your team sees the sources next to every reply, so checking one by hand is a click and not a search.

The limit is the one I described above. It can tell that a reply doesn't match your page. It can't tell that the page is from 2024.

::magpie See a held reply | Look at which claims were found, which weren't, and what happens next. | /features/fact-check/ | See the fact check

## Conclusion

Split the reply into claims, find each one, and look twice at conditions. Do that by hand until you know what your AI gets wrong, then automate it and keep reading 20 a week.

If you want to start small, pull up the last five replies your AI sent and check only the numbers. It takes ten minutes, and it'll tell you how worried to be.

## FAQ

### Can AI fact-check itself?
A separate check works better than asking the same model if it's sure. Give a second model only the draft and the sources, and ask it to quote the sentence that backs up each claim.

### How long does it take to fact-check an AI reply?
About two minutes by hand for a short reply, once you know where things are. An automatic check adds a moment before sending. In MagpieReply it's about half a second.

### What is the most common mistake in AI replies?
It depends on your content, but missing conditions are easy to overlook. The fact is real, and the season, plan, country or product it applies to got left out.

### Do I need to check replies that customers rated well?
Yes, a few. Customers rate how the reply felt. Someone can give five stars to a wrong answer and find out on Saturday.

### Should customers see the sources?
A link to the right help page is useful when they'll need the steps again. For your team, seeing the sources is a must, because that's what makes a check quick enough to do.

## Related Posts

- [How to Stop AI Chatbots From Making Things Up](/blog/how-to-stop-ai-chatbots-from-making-things-up/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [Best AI Agents That Check Their Answers Before Replying](/blog/best-ai-agents-that-check-their-answers-before-replying/)
- [How to Structure a Knowledge Base for AI](/blog/how-to-structure-a-knowledge-base-for-ai/)
- [How to Write a Help Article](/blog/how-to-write-a-help-article/)
