---
title: Customer Support for Subscription Businesses
desc: Customer support for a subscription business, from first box to last, with messages for renewals, failed payments and pauses, plus the new UK rules for 2027.
keyword: customer support for subscription business
kind: guide
topic: 289
group: Run a support team
published: 2027-04-21T09:10-04:00
checked: 2026-12-31
---
When someone buys a lamp, you have to make them happy once. When someone subscribes, they decide again every month. Usually they don't think about it at all, until a charge surprises them, a box is late or a card expires. Then they open their email, and your support team gets one conversation to decide how it goes.

That makes support in a subscription business a little different. Fewer questions are about the product, and more are about dates, money and control: when will I be charged, can I skip one, how do I stop?

This guide walks through those moments in the order customers meet them. It has messages to copy, and a section on the law, because the UK has new rules for subscriptions from January 1, 2027.

::answer
Good customer support for a subscription business prevents surprises. Tell people before each important charge, make skipping, pausing and canceling easy, contact them quickly when a payment fails, and answer billing questions with the exact date and amount. Then track why people write, per 100 subscribers, so you can remove the biggest cause.

- Put the next charge date in every order email.
- Write about a failed payment as if you're doing the customer a favor, because you are.
- Let people leave without a struggle. Some of them will come back.
::end

## What Makes Subscription Support Different?

The relationship never pauses, so small problems add up. A one-time buyer forgets a clumsy reply. A subscriber remembers it on the next billing day, when they're already asking themselves if they still need this.

There's a bright side too. You know who's writing, what they have and what usually happens next. That means you can answer some questions before they're asked.

Let's use an example. Postmark & Pine is a company we've made up that sends a box of stationery each month for $24. It has 900 subscribers and two people who answer them. Last month they had 180 conversations, or **20 for every 100 subscribers**:

| Reason for writing | Conversations | Share |
|---|---|---|
| Skip or pause a box | 41 | 23% |
| Where's my box? | 38 | 21% |
| Cards and charges | 34 | 19% |
| Cancel | 27 | 15% |
| Change of address | 22 | 12% |
| Everything else | 18 | 10% |

Hardly anybody asked about pens. About nine in ten wrote to change something, find something or understand a charge. Your list will look different, but do make one. It tells you which of the next sections to read first.

## The First Month: Set Expectations

New subscribers have the most questions, and nearly all of them are predictable. Answer these in the welcome email, in plain sight:

- When will the first one arrive, and what day do the others come?
- When's the next charge, and how much will it be?
- What's the last day to change or skip a box?
- Where do I go to pause or cancel?

It can feel strange to explain canceling in a welcome email. It works in your favor, though. Someone who knows the door is open doesn't need to check it.

::copy Welcome email
Hi {{name}}, and welcome!

Your first box ships on {{date}} and takes about {{4}} days.
Next charge: {{$24}} on {{date}}, and then on the {{5th}} of each month.
Want to skip one? You can, until the {{1st}}: {{link}}
To pause or cancel, go here: {{link}}. It takes a minute.

If anything's odd in your first box, reply to this email. It comes straight to us.

{{your name}}
::end

## Before a Renewal: No Surprise Charges

"What's this charge?" is a question nobody enjoys. The customer feels tricked, you have to defend yourself, and it may end in a dispute with the bank.

A short reminder before a charge prevents most of that. For a monthly box, you can put the next date in every shipping email. For a yearly plan, or at the end of a free trial, send a separate message, because twelve months is long enough to forget anything.

::copy Renewal reminder
Subject: Your {{product}} renews on {{date}}

Hi {{name}},

Your yearly plan renews on {{date}} for {{$240}}. Last year you paid {{$228}}, so that's {{$12}} more.

Happy to carry on? You don't need to do anything.
Prefer to stop? Cancel by {{date}} here: {{link}}

Your next charge after this one would be on {{date}}.

{{your name}}
::end

If you sell to people in the UK, a reminder has to include certain details. We'll get to those below.

Will some people cancel because you reminded them? Yes, a few. Those are the same people who'd have written an angry email a week later and asked for the money back.

If the price is going up, say so in its own message, well ahead, with both prices in it. Hiding the news in paragraph six is how a $2 increase turns into fifty conversations.

## When a Payment Fails

Cards expire, get replaced or hit a limit. The customer usually hasn't decided to leave, and may not even know. This is called *involuntary churn*: you lose a subscriber who wanted to stay.

It's partly a job for your billing system. Stripe, for example, can [retry a failed payment by itself](https://docs.stripe.com/billing/revenue-recovery/smart-retries). New Stripe accounts try up to eight times within two weeks, unless you change it. It can also [email the customer after a failed payment](https://docs.stripe.com/billing/revenue-recovery/customer-emails) with a link to update their card, once you've switched that on. Some declines can't be retried at all, such as a card reported lost, so the email matters.

Then it's your turn. Here's how a month could look at Postmark & Pine:

| | Subscribers |
|---|---|
| Payments that failed | 45 of 900 |
| Paid after an automatic retry | 22 |
| Paid after a message from the team | 14 |
| Lost | 9 |

Those 14 people are worth $336 in that month alone, and without a note they'd probably have dropped off the list. Keep it light. An expired card isn't misbehavior.

::copy First message after a failed payment
Hi {{name}},

Your bank didn't let the payment for your {{May}} box through. That's often an expired card, so it's probably nothing to worry about.

You can update it here: {{link}}. If it's sorted by {{date}}, your box will still ship on time.

Did you mean to stop? That's fine too. Reply "stop" and I'll take care of it.

{{your name}}
::end

::copy Second message, about a week later
Hi {{name}},

The payment still hasn't gone through, so I've put your {{May}} box on hold. You haven't been charged, and you don't owe anything.

Here's the link again if you'd like to carry on: {{link}}. After {{date}} I'll close the subscription, so that nothing more happens without you.

{{your name}}
::end

Two messages are enough for most small businesses. Check that what you say about money is true for your own terms, especially if the customer has already received something.

Please don't ask anyone to send card details by email or chat. Always give them the link.

## Skip, Pause, Swap or Cancel

Forty-one people wrote to Postmark & Pine to skip or pause a box. Each needed a reply, and a reply took about five minutes. A link that lets them do it alone would save over three hours a month, and customers get to manage it at midnight.

Offer the options in this order on the page: skip one, pause until a date, change the plan, cancel. Put them all in the same place and in the same size of letters. Someone who has 14 unopened notebooks at home may be delighted to find "every other month".

When a pause ends, tell people a week beforehand. A subscription that wakes up without warning looks exactly like an unwanted charge.

As for canceling, confirm it, give the end date and say if there'll be another payment. We have nine ready replies in [How to Respond to a Cancellation Request](/blog/how-to-respond-to-a-cancellation-request/), so we won't repeat them here.

## Know the Rules Where Your Customers Live

Subscription law is changing, and support usually notices it first. This is a summary to help you ask good questions. It isn't legal advice, so check the details with a lawyer.

**In the US**, federal law says that anyone charging for an online subscription must [state the terms clearly, get consent first, and offer a simple way to stop the charges](https://www.law.cornell.edu/uscode/text/15/8403). A stricter federal "click to cancel" rule was [struck down in July 2025](https://www.gtlaw.com/en/insights/2026/3/ftc-seeks-comment-on-potential-updates-to-negative-option-rule). In March 2026 the Federal Trade Commission [started asking the public](https://www.govinfo.gov/content/pkg/FR-2026-03-13/html/2026-04952.htm) whether it should write new ones. We found no finished rule by the end of December 2026. Many states have their own laws as well.

**In the UK**, new rules cover consumer subscriptions that start [on or after January 1, 2027](https://www.legislation.gov.uk/uksi/2026/1365/made). The [official guidance](https://assets.publishing.service.gov.uk/media/6b198c6032c9f5eec411ecb6/subscription-contracts-rules-guidance.pdf) from December 2026 is 77 pages long. These are the points your support team will feel most:

| What it asks for | What it means for support |
|---|---|
| Reminder notices, roughly every six months for monthly plans, before a trial ends and before a yearly renewal | More people will write around those dates |
| A simple way out. If people can join online, they must be able to leave online | An email address alone isn't enough |
| Offers mustn't slow down the exit, and feedback can't be required | Don't ask "why?" before you confirm |
| A written notice when a contract ends | Your confirmation email needs certain details |
| A 14-day cooling-off period at the start, and again after a trial or a yearly renewal | Expect refund questions in those two weeks |

Annex C of the guidance lists what a reminder must say, including the amount, the date, the previous price and how to stop. There are exceptions to the rules, for example for some charities and utilities. Even if you don't sell in the UK, it's a decent list to live by.

## Answers Every Subscription Team Needs

Write these down once, on your help pages and as saved replies. A customer who asks about money wants a number and a date in the first sentence.

::copy "What's this charge?"
Hi {{name}},

That's your {{May}} box: {{$24.00}}, charged on {{May 5}} to the card ending in {{4 digits}}. It shows as "{{name on statement}}".

The next one is due on {{June 5}}. If you weren't expecting it, tell me and I'll look into it today.
::end

::copy "I forgot to skip this month"
Hi {{name}},

It happens! Your box {{hasn't shipped yet, so I've skipped it and refunded the $24}}.

Next month's cutoff is {{date}}. Would you like me to skip that one too?
::end

The second reply depends on a policy, so decide on it before you need it. A simple version is that anyone gets a free pass the first time. It costs you one box and saves the argument.

## Which Numbers to Watch

Four are enough at the start:

- **Conversations per 100 subscribers.** It lets you compare a busy month with a quiet one. Ours was 20.
- **Share about charges.** When it rises, people are being surprised somewhere.
- **Failed payments that came back.** For our example, 36 of 45, or 80%.
- **Cancellations with a reason,** collected after the fact and in the customer's own words.

Look at when messages arrive, too. If everybody is charged on the 5th, the 5th and 6th will be loud. Keep those mornings free of meetings.

## Support for Subscriptions With MagpieReply

MagpieReply is ours, and it can take a fair part of the list above. Its AI agent, Magpie, answers from your help pages: how to skip, when the cutoff is, where to update a card. With Stripe connected it can also look up the recent charges of the person who's asking, after checking who they are, so "Was I charged twice?" gets an answer with dates.

It only reads in Stripe. Refunds go to your team with the charge already found, and so do people who are upset or want to leave. It can't pause or cancel a subscription in Stripe for you either. If you have an API of your own, it can request a change there, and an admin approves it first.

You could write a short procedure for charges. Look up the payment, explain the date and amount, and hand over to billing if two charges match. Starter is $49 a month with 300 credits. Postmark & Pine's 180 conversations fit inside, even if Magpie answered every one.

::magpie Answer "what's this charge?" in seconds | Magpie finds the payment in Stripe, explains it, and passes refunds to your team. | /integrations/ | See integrations

## Conclusion

Subscribers stay when they feel in control. Tell them what's coming, make it easy to change their minds, rescue the payments that failed by accident, and write down why people get in touch.

If you do one thing this week, open the last email your subscribers got and look for the next charge date. If it isn't there, add it. It's one line, it'll save you a stack of worried messages, and people will trust you a little more each month.

## FAQ

### How do subscription businesses reduce support tickets?
Start with the top reason people write. For many that's skipping, delivery or charges. A self-service page, a next charge date in each email and a tracking link remove a good part of those.

### What should you say when a subscription payment fails?
Say what happened in a neutral tone, give a link to update the card and a date to do it by. Make clear what happens to their order. Avoid words like "overdue" when it's only an expired card.

### Should customers be able to cancel online?
Yes. It's the kindest choice, and in more and more places it's required. Under the UK rules for contracts from January 1, 2027, people who can sign up online must be able to leave online.

### What is involuntary churn?
It's when a subscriber leaves without meaning to, usually because a payment failed. Automatic retries and one friendly message win many of them back.

### How many support people does a subscription business need?
Multiply conversations by the minutes each takes. Postmark & Pine's 180 conversations at 8 minutes come to 24 hours a month, which two people can share beside other work.

## Related Posts

- [How to Respond to a Cancellation Request](/blog/how-to-respond-to-a-cancellation-request/)
- [How to Respond to a Refund Request](/blog/how-to-respond-to-a-refund-request/)
- [Best Customer Support Software for SaaS Companies](/blog/best-customer-support-software-for-saas-companies/)
- [How to Reduce Support Ticket Volume](/blog/how-to-reduce-support-ticket-volume/)
- [How to Write a Customer Service Email](/blog/how-to-write-a-customer-service-email/)
