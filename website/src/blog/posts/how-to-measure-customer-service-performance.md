---
title: How to Measure Customer Service Performance (With Formulas)
desc: Measure customer service performance with 8 metrics. Get the formula for each, one month worked out from start to finish, and what to do when a number is bad.
keyword: how to measure customer service performance
kind: guide
topic: 93
group: Measure and improve
published: 2027-01-15T15:35-05:00
checked: 2026-12-26
---
Say your average first response time last month was 1 hour and 50 minutes. Is that good?

You can't tell. It could mean that everyone waited about two hours. It could also mean that nine people got an answer within 40 minutes, and one waited 16 hours over the weekend. Those are two very different teams, and they'd have the same number in the report.

Measuring customer service is mostly about knowing what each number hides. This guide has the formulas for eight of them, and a full month worked out so you can copy the math into your own spreadsheet.

::answer
To measure customer service performance, track a small set of numbers in three groups: speed (first response time, resolution time), quality (CSAT, first contact resolution, reopen rate) and load (volume, backlog, cost per conversation). Compare them with your own last month, and read ten real conversations next to the report.

- Use the median for times. Averages get pulled up by a few bad cases.
- Never look at speed without a quality number beside it.
- Change one thing at a time, then measure again.
::end

## The 8 Customer Service Metrics and Their Formulas

| Metric | Formula |
|---|---|
| First response time | Time of first reply − time of the customer's message. Take the median |
| Resolution time | Time closed − time opened. Take the median |
| CSAT | Positive ratings ÷ all ratings × 100 |
| First contact resolution | Conversations solved without a second contact ÷ conversations solved × 100 |
| Reopen rate | Conversations reopened ÷ conversations solved × 100 |
| Contact rate | Conversations ÷ orders (or customers) × 100 |
| Backlog | Open at the start + new − solved |
| Cost per conversation | Total support cost ÷ conversations solved |

You don't need all eight on Monday. If you're starting from zero, take first response time, CSAT and backlog. Those three tell you if people wait too long, if they're happy with what they get, and if you're keeping up.

## A Worked Example: One Month at an Online Board Game Shop

Say you run an online shop that sells board games, with three people answering customers. Here's November:

| What you counted | November |
|---|---|
| Open conversations on November 1 | 24 |
| New conversations | 640 |
| Conversations solved | 608 |
| Solved without a second contact | 456 |
| Reopened | 38 |
| Surveys answered | 152 |
| Ratings of 4 or 5 out of 5 | 133 |
| Orders | 3,200 |
| Total support cost (pay plus software) | $9,120 |

Let's go through them.

### First response time

Take ten conversations from one busy weekend, sorted by how many minutes each customer waited:

4, 6, 7, 9, 12, 14, 18, 25, 40, 965

- **Average:** they add up to 1,100. Divide by 10, and you get **110 minutes**.
- **Median:** the middle two are 12 and 14, so the median is **13 minutes**.

The average says "almost two hours". The median says "a quarter of an hour". The median is what a typical customer felt, so report that one.

But don't throw away the 965. That's one person who waited 16 hours with a birthday party the next day and three pieces missing. Next to the median, write down how many people waited longer than your limit. Here, 9 out of 10 got a reply within an hour, and one didn't. That's a report someone can act on.

Two more things to settle before you count. Do nights and weekends count? If you're closed, measuring in business hours is fairer to your team, but the customer still waited all night, so I'd look at both now and then. And do automatic messages count? No. "We've received your message" isn't a reply.

### Resolution time

Same method: from the first message to the moment it's solved, and then the median.

Be careful with this one. It's the easiest number to improve by doing a worse job. A team that's told to bring it down will start closing conversations early. That's why it needs the reopen rate next to it.

### CSAT

CSAT stands for customer satisfaction score. You ask people to rate the conversation, usually from 1 to 5, and count the 4s and 5s as positive.

133 ÷ 152 × 100 = **87.5%**

Then check how many people answered. If you sent a survey after all 608 solved conversations, 152 ÷ 608 × 100 = **25%** of them replied. So your score comes from a quarter of your customers, and usually the happiest and angriest quarter.

With small numbers, CSAT jumps around. If only 12 people answer in a week, one bad mood moves the score by 8 points. Look at it by month.

### First contact resolution

456 ÷ 608 × 100 = **75%**

Three out of four customers got what they needed without writing twice about the same thing. The other 152 had to come back. Read some of those. You'll often find that the first reply answered the question and missed the obvious next one, such as "yes, you can return it" without saying how.

Teams define "second contact" differently. A common way is to count any new message about the same problem within 7 days. Choose your definition, write it down, and don't change it in the middle of the year.

### Reopen rate

38 ÷ 608 × 100 = **6.25%**

These are conversations that you thought were done and weren't. If it goes up while your resolution time goes down, people are closing too early.

### Contact rate

640 ÷ 3,200 × 100 = **20 conversations per 100 orders**

This is my favorite, because it's the only one that measures the whole company and not only the support team. If one in five orders leads to a question, something about the orders is unclear.

It also stops you from panicking. Say that December brings 900 conversations. It looks terrible, until you see that there were 5,000 orders. That's 18 per 100, so you've improved.

### Backlog

24 + 640 − 608 = **56 open conversations**

You started with 24 and ended with 56. The month looked busy and productive, with 608 conversations solved, and you still fell behind by 32. If that happens three months in a row, no amount of effort will fix it. You need fewer questions, more help, or some automation.

### Cost per conversation

$9,120 ÷ 608 = **$15**

Include pay, software and the hours of anyone who helps out. It's useful for decisions such as "is it worth writing a proper page about missing pieces?" If a new article prevents 40 conversations a month, that's about $600 of work your team can spend on something else.

Don't turn it into a target. The cheapest conversation is one you answer badly in four words.

## Which Numbers Belong Together

Any single number can be made to look good. Pairs are harder to fool.

| If you push this... | Watch this |
|---|---|
| First response time | First contact resolution. Fast replies that say nothing don't help |
| Resolution time | Reopen rate |
| Conversations per person | CSAT |
| AI resolution rate | How many of those customers wrote again |
| Contact rate | Complaints elsewhere. You can always cut contacts by hiding the contact page |

## How to Measure an AI Agent

If AI answers some of your customers, give it its own line in the report. Mixing it with your team makes both harder to read.

AI resolution rate = conversations the AI solved alone ÷ conversations it took part in × 100

Say the game shop's AI joined 320 conversations and closed 176 without a person. That's 176 ÷ 320 × 100 = **55%**.

Now be strict about "solved". Some tools count a conversation as solved when the customer stops replying. Perhaps they were happy. Perhaps they gave up and bought the game somewhere else. So take away the ones who came back about the same thing within a week. If that's 24 of them, you get 152 ÷ 320 = **47.5%**. It's a less exciting number, and you can trust it more.

Ask any vendor how they define it before you compare percentages. [How to Improve an AI Agent's Resolution Rate](/blog/how-to-improve-an-ai-agents-resolution-rate/) goes further into this.

One more effect: when AI takes the easy questions, your team is left with the hard ones. Their resolution time will go up and their CSAT may dip. They haven't become worse. Their job has.

## What's a Good Number?

You'll find benchmark tables all over the internet. Be careful with them. A bank, a software company and a board game shop have different customers, different channels and different ideas of what "resolved" means.

Your own last three months are a better comparison. Set targets like this:

1. Measure for a month without changing anything.
2. Choose the one number that bothers you most.
3. Set a target you could reach in three months, such as "median first response from 45 minutes down to 30".
4. Write down what you'll do to get there. A target without a change is a wish.

## A Report That Fits on One Page

Long reports get admired and ignored. Send something like this once a week, and spend more time on the last three lines than on the numbers.

::copy Weekly customer service report
Week of [date]

New: 152 (last week 160)
Median first reply: 13 min (last week 15). Waited over 4 hours: 5 people
CSAT: 88% from 41 ratings
Open on Friday: 56 (last week 49)

What people asked about most: missing pieces, late parcels, gift wrapping
What went wrong: 5 people waited over the weekend because nobody was on Saturday
What we're changing: Joana covers Saturday 10 to 12 for the next four weeks
::end

Then open ten conversations at random and read them from start to finish. Twenty minutes. The numbers tell you where to look, and the conversations tell you what's going on. I'd give up half of the metrics on this page before I gave up that habit.

## Be Careful With Numbers About People

You can count conversations per person, and you'll want to. Please talk about it with the team before you put it on a wall.

If Ravi closes 60 a week and Lena closes 35, it might mean that Lena is slow. More often it means that Lena gets the difficult ones, because she's good. If you reward the count, she'll learn to leave them for somebody else.

Use personal numbers to start a conversation, together with a few of that person's actual replies. Use team numbers for targets.

## Measuring It in MagpieReply

[Reports](/features/reports/) come with the inbox on every plan. You'll find conversations, first response time, resolution time and CSAT there, for any date range, by agent, inbox, team and label. You can count times in business hours only, and download any report as a CSV file.

Two notes on how our numbers work, since this article has been picky about it. First response and resolution times in the reports are averages, so if you want the median, write down the waits from a sample of conversations and take the middle one, as we did above. CSAT counts ratings of 4 and 5 as positive, as in the example above.

Magpie, the AI agent, has its own report: drafts sent, edited and discarded, conversations it solved alone, and what it handed over and why. That part is in early access. Contact rate and cost per conversation need your order count and your payroll, so you'll do those yourself.

::magpie See reply times, workload and satisfaction | Reports by agent, inbox, team and label, with the AI's results on their own page. | /features/reports/ | See the reports

## Conclusion

Pick three numbers, use medians for time, and put a quality number next to every speed number. Compare yourself with your own last month, and read real conversations while you do it.

To start today, write down how many conversations are open right now. Do the same next Friday. If the second number is bigger, you already know the first thing to work on.

## FAQ

### What are the most important customer service metrics?
For a small team: first response time, CSAT and backlog. Add first contact resolution when you want to improve quality, and contact rate when you want fewer questions.

### How do you calculate CSAT?
Divide the number of positive ratings by the number of all ratings, then multiply by 100. With 133 positive ratings out of 152, that's 87.5%. On a scale of 1 to 5, positive usually means 4 or 5.

### Should I use the average or the median for response time?
The median, plus a count of everyone who waited too long. One weekend message can double an average.

### What's the difference between CSAT and NPS?
CSAT asks about one conversation. NPS asks how likely someone is to recommend your company, so it's about everything you do. Use CSAT to judge your support.

### How often should you check these numbers?
Look at backlog and the oldest open conversation every day, the main numbers every week, and trends once a month. Checking CSAT every day will only make you nervous.

## Related Posts

- [How to Reduce First Response Time](/blog/how-to-reduce-first-response-time/)
- [How to Manage a Shared Support Inbox](/blog/how-to-manage-a-shared-support-inbox/)
- [How to Reduce Support Ticket Volume](/blog/how-to-reduce-support-ticket-volume/)
- [How to Improve an AI Agent's Resolution Rate](/blog/how-to-improve-an-ai-agents-resolution-rate/)
- [How to Scale Customer Support Without Hiring](/blog/how-to-scale-customer-support-without-hiring/)
