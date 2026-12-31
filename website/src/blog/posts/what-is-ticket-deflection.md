---
title: What Is Ticket Deflection?
desc: Ticket deflection means customers get answers without contacting your team. See three ways to count it, why they disagree, and how to do it kindly.
keyword: ticket deflection
kind: guide
topic: 276
group: Help desk and shared inbox
published: 2027-04-14T14:10-04:00
checked: 2026-12-31
---
Here's one month at a parking app, told three ways.

"92% of our help visitors never needed to contact us," says the slide for investors. "Our deflection rate is 5," says the support tool. "It's 46%," says the person who read the conversations.

All three are looking at the same month, and nobody is lying. They're counting different things and calling each one ticket deflection. If you've ever tried to compare your number with somebody else's and felt a bit lost, that's why.

Let's clear it up. You'll learn what the term means, how each formula works on the same data, and how to help people help themselves without locking the door behind them.

::answer
Ticket deflection is when a customer gets an answer from a help page, an AI agent or another self-service option, so they don't need to contact your team. The strictest way to measure it is confirmed self-service answers ÷ (confirmed answers + tickets created) × 100.

- Leaving without asking isn't proof that someone was helped.
- Write your definition next to the number, because there's no standard one.
- Track how many "deflected" people come back within three days.
::end

## What Is Ticket Deflection?

A ticket is one request for help that reaches your team. It's deflected when the customer finds the answer some other way first.

Take Bea, who parked downtown and needs a receipt for work. She opens the parking app's help page, types "receipt" and learns that it's under History, three dots, Download. It takes her 40 seconds. In a world without that page she'd have written an email, and someone would have sent the same three steps the next morning.

We'll admit that we don't love the word. "Deflect" sounds like something you do to an arrow. Customers aren't being kept out, if you do this well. They're being let in through a quicker door.

The usual tools are:

- A help center with a search box
- An AI agent or chatbot in the app or on the website
- Answers shown next to a contact form as someone types
- Account pages where people can do the thing themselves, such as changing a license plate

## True and False Deflection

This is the part that decides whether your number means anything.

**True deflection:** Bea downloads the receipt and gets on with her day.

**False deflection:** Bea reads the page, can't find the three dots because her phone runs an older version, gives up and pays for parking out of her own pocket. She'll use a different app next time.

In a simple report the two look the same. Both are a visit with no ticket after it. The second one costs you a customer, and it shows up in green.

Zendesk makes the same point in its article on [deflection and resolution](https://www.zendesk.com/blog/ai/workflow-automation/ticket-deflection-vs-resolution/): a high deflection rate can hide unresolved issues or people who gave up.

## How to Calculate Ticket Deflection

There are three common methods. We'll run our parking app's month through each one. The app and its numbers are invented:

| What happened in the month | Count |
|---|---|
| People who visited the help center | 3,000 |
| Of those, people who then contacted the team | 240 |
| People who sent at least one ticket, in total | 600 |
| Tickets created, in total | 640 |
| Clicked "Yes, this solved it" on a help page | 400 |
| Of those, wrote in within 72 hours anyway | 50 |
| Told the AI agent their problem was solved | 230 |
| Of those, wrote in within 72 hours anyway | 30 |

### Method 1. Visitors who didn't write

**(Help visitors − visitors who contacted you) ÷ help visitors × 100**

(3,000 − 240) ÷ 3,000 × 100 = **92%**

It's easy to count and very flattering. It treats everybody who left as a success, including people who were only looking for the opening hours or closed the page in frustration. Use it to watch a trend if you have nothing else, and don't put it on a slide without explaining it.

### Method 2. The self-service ratio

**Help center users ÷ people who sent tickets**

3,000 ÷ 600 = **5**, often written as 5:1

This is the [formula Zendesk gives](https://www.zendesk.com/blog/ticket-deflection-currency-self-service/) for the ticket deflection rate, which it also calls the self-service score. A 5 says that five people used the help center for each person who sent a ticket. It's quick, and it doesn't claim that the five were happy.

### Method 3. Confirmed answers

**Confirmed answers ÷ (confirmed answers + tickets) × 100**

Here you only count people who said it worked and didn't come back about it. That's 350 from help pages (400 − 50) and 200 from the AI agent (230 − 30), so 550.

550 ÷ (550 + 640) × 100 = **46%**

Metabase, which makes reporting software, [recommends this approach](https://www.metabase.com/metrics/deflection-rate): ask for a clear signal, then check that the person opened no ticket within a window, with 72 hours as a sensible default.

It'll come out low, since most happy people never click a button. We'd still choose it. A number that's a bit too modest is safer to plan with than one that's far too kind.

### Which number should you use?

| Method | Result here | Good for | Watch out for |
|---|---|---|---|
| Visitors who didn't write | 92% | A rough trend | Counts people who gave up |
| Self-service ratio | 5:1 | Seeing if people use your help center | Says nothing about success |
| Confirmed answers | 46% | Decisions and budgets | Misses quiet successes |

Pick one, write down the rules and keep them for a year. And if a vendor quotes you a deflection rate, ask which of these they mean before you're impressed.

::copy Our deflection rule
We count a question as deflected when:
1. The customer clicked "solved" or told the AI agent it was solved, and
2. They didn't contact us about it within 72 hours.
We leave out: visits with no signal, spam, and people who asked for a person.
We measure: on the 5th, for the month before.
Next to it we show: how many came back, and our satisfaction score.
::end

## Is There a Good Ticket Deflection Rate?

There's no benchmark we'd ask you to aim for. Since companies count in different ways, one firm's 30% may be better service than another's 80%.

Compare yourself with last quarter, and look at the mix of questions. A parking app gets plenty of "where's my receipt?" and can deflect a lot. A company that handles funeral arrangements shouldn't try.

## Why Ticket Deflection Matters

**Customers get their answer sooner.** At 11 pm in a parking garage, a page that works beats a friendly person at nine tomorrow.

**Your team gets the interesting work.** If the receipt questions take care of themselves, there's time for the man who was charged in a city he's never visited.

**It saves hours, within reason.** Suppose a ticket takes five minutes. The parking app's 550 confirmed answers would be about 46 hours of replies a month. That's the upper limit, because some of those people would never have written at all. Halve it if you're putting it in a budget.

## How to Deflect Tickets Without Annoying People

### Start with ten questions

Look at last month's tickets and write down the ten that repeat most. Then cross out any that need a decision, such as a refund. What's left is your list, and it's normally shorter than you'd expect. [How to Automate Repetitive Customer Questions](/blog/how-to-automate-repetitive-customer-questions/) shows how to sort them.

### Put the answer where the question comes up

The receipt answer belongs on the History screen, next to the receipt. A good help center matters too, but few people go looking for one while they're standing at a barrier.

### Write for the person who's stuck

Use their words for the title. "How do I get a receipt?" will be found. "Transaction documentation" won't be. Then put the steps first and the background afterward. There's a full walkthrough in [how to write a help article](/blog/how-to-write-a-help-article/).

### Let people do it themselves

The best answer is sometimes a button. If 60 people a month ask to change a license plate, no article will be as good as letting them edit it.

### Always leave a way to reach a person

Put it on every help page and in every AI chat. It feels risky if you're trying to lower a number, and it's the thing that keeps the number honest.

It pays off as well. Gartner surveyed customers about moving from self-service to a person, and [CRM Magazine reported the results](https://www.destinationcrm.com/Articles/ReadArticle.aspx?ArticleID=160424) in September 2023. Of those who found the move easy, 74% said they'd use self-service again next time. When it took a lot of effort, fewer than half would go back to it. So a good way out makes people more willing to come in.

::copy The last line of every help article
Still stuck? [Send us a message] and tell us what you see on your screen. A person will answer by {{time}}.
::end

## Deflection, Containment and Resolution

You'll see these three side by side in reports about AI. They answer different questions.

| Term | It asks | Bea's version |
|---|---|---|
| Deflection | Did a ticket reach the team? | No ticket was created |
| Containment | Did the chat stay with the bot? | She never got passed to a person |
| Resolution | Was the problem solved? | She has her receipt |

Only the last one is what Bea wanted. If you can measure just one thing about an AI agent, measure whether problems get solved, and have a look at [how to improve an AI agent's resolution rate](/blog/how-to-improve-an-ai-agents-resolution-rate/).

There's also a step before all of this. A receipt that arrives by email after each payment would mean Bea never has a question in the first place. That's called reducing volume at the source, and [this guide](/blog/how-to-reduce-support-ticket-volume/) is about exactly that.

## Signs Your Deflection Has Gone Wrong

::checklist Check these once a month
- The deflection rate rises while satisfaction falls
- More people open a chat with "agent" or "human"
- Tickets start with "I already read your help page"
- Bad reviews mention that nobody can be reached
- The contact link has moved somewhere harder to find
::end

One tick is worth a look. If you see three, stop improving the number and read 20 conversations. The reason is usually sitting in the first five.

## Ticket Deflection With MagpieReply

We make MagpieReply, and two parts of it are built for this. The [help center](/help-center/) gives you a searchable site on your own domain, and its popular articles show in the chat window before someone types. Magpie, the AI agent, answers from those same articles, and each answer is checked against them before it's sent.

When Magpie can't find an answer, or a customer asks for a person, the chat goes to your team with a short note. Reports show what it solved alone and what it handed over. They won't work out method 3 for you, so you'd still need to look for people who came back.

Each conversation Magpie answers uses one credit, solved or not, and Starter has 300 a month for $49. If a plain help page can answer your top ten questions, publish that first. It's the cheapest deflection there is.

::magpie Answers your customers can find | A help center on your own domain, and an AI agent that reads it. | /help-center/ | See the help center

## Conclusion

Ticket deflection counts the questions that got answered before they reached your team. Which formula you use changes the result from 92% to 46% in the same month, so say how you count, favor confirmed answers and keep an eye on the people who return.

Your next step can be tiny. Take the question your team answered most often this week, publish the answer where people get stuck, and add a link to a real person underneath. Somewhere, a Bea gets home ten minutes earlier.

## FAQ

### What does it mean to deflect a ticket?
It means the customer got what they needed from self-service, such as a help article or an AI agent, and had no reason to contact your team. A person who gave up shouldn't be counted.

### How do you calculate ticket deflection rate?
Divide confirmed self-service answers by confirmed answers plus tickets, then multiply by 100. Some tools divide help center users by ticket senders, which gives a ratio such as 5:1.

### Is ticket deflection good or bad for customers?
It's good when they get a correct answer faster. It turns bad when the aim is to keep people away from your team, for example by hiding the contact link.

### What's the difference between ticket deflection and call deflection?
Call deflection does the same for phone calls. It often means offering callers a text, a chat or a link while they wait. The same warning applies: check that the problem really got solved.

### Does an AI agent count as deflection?
Yes, if it solves the problem and no person has to step in. Count a conversation only when the customer confirms it or doesn't come back within your chosen window.

## Related Posts

- [How to Reduce Support Ticket Volume](/blog/how-to-reduce-support-ticket-volume/)
- [How to Create a Help Center](/blog/how-to-create-a-help-center/)
- [How to Automate Repetitive Customer Questions](/blog/how-to-automate-repetitive-customer-questions/)
- [What Is First Contact Resolution?](/blog/what-is-first-contact-resolution/)
- [How to Set Up Chatbot to Human Handoff](/blog/how-to-set-up-chatbot-to-human-handoff/)
