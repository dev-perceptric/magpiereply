---
title: What Is a CSAT Score, and What's a Good One?
desc: A CSAT score is the share of customers who rate you 4 or 5 out of 5. See the formula, real 2025 and 2026 benchmarks, and how many answers you need.
keyword: what is a csat score
kind: guide
topic: 245
group: Measure and improve
published: 2027-03-30T09:10-04:00
checked: 2026-12-31
---
Your new report says "CSAT: 79%". Should you be pleased?

If you got 79% on a school test, you'd know. Here it depends on who you ask. One 2026 benchmark report would put you right in the middle of the pack. Another would put you well below average. Both are based on real surveys, and both are right about the companies they looked at.

So let's work out where a 79 comes from, what the published averages are really comparing, and how to tell if your own number is good news. You'll need about five minutes and, at one point, a calculator.

::answer
A CSAT score (customer satisfaction score) is the percentage of customers who gave you a good rating, usually 4 or 5 out of 5. As a rough guide, 80% is typical and 90% or more is strong, but published averages run from about 80% to 88% depending on whose surveys are counted.

- Formula: good ratings ÷ all ratings × 100.
- With fewer than about 100 ratings, small ups and downs are mostly chance.
- The best comparison is your own score from the last three months.
::end

## What Is a CSAT Score?

CSAT is short for customer satisfaction score. After a chat, an order or a visit, you ask the customer something like "How satisfied were you with the help you got today?" They pick an answer, normally from 1 (very unsatisfied) to 5 (very satisfied).

Your score is the share of people who picked one of the two best answers. It's a percentage from 0 to 100.

It only covers the thing you asked about. A high score after support chats means the chats go well. It doesn't promise that people like your prices, or that they'll be back next year.

## How to Calculate a CSAT Score

**CSAT = number of 4s and 5s ÷ number of all ratings × 100**

Let's take a made-up business that alters clothes by post. You send in a jacket, they shorten the sleeves and mail it back. Last month 58 customers rated their support:

| Rating | Customers |
|---|---|
| 5, very satisfied | 34 |
| 4, satisfied | 12 |
| 3, neutral | 5 |
| 2, unsatisfied | 3 |
| 1, very unsatisfied | 4 |
| **Total** | **58** |

34 + 12 = 46 good ratings. 46 ÷ 58 × 100 = **79.3%**

If you keep ratings in a spreadsheet, with one per row in column B, this does the work:

::copy Spreadsheet formula for CSAT
=COUNTIF(B2:B1000,">=4")/COUNT(B2:B1000)
::end

Set the cell to show a percentage. It works in Google Sheets and Excel, and empty rows are ignored.

### Three numbers that all get called CSAT

Take the same 58 ratings and do the math in another way:

| Method | Math | Result |
|---|---|---|
| 4s and 5s (the usual one) | 46 of 58 | 79.3% |
| Only 5s, sometimes called top box | 34 of 58 | 58.6% |
| Average rating | 243 points over 58 ratings | 4.2 out of 5 |

Same customers, same month. This is why the first question to ask about anybody's CSAT is how they counted. An average of 4.2 isn't "84%", either, even though it's tempting to divide by five.

## What Is a Good CSAT Score?

Here are the published figures we could trace back to somebody's data or own guidance, with what each one measures:

| Source | Figure | What it's based on |
|---|---|---|
| [Survicate](https://survicate.com/reports/csat-survey-benchmarks/) | Median 80.0%. The middle half of surveys fell between 64.8% and 90.0% | 1,259 surveys from 370 companies in 2025 |
| [Simplesat](https://www.simplesat.io/csat-nps-benchmarks) | 87.8%. Nearly two-thirds of companies were at 90% or higher | 3.5 million responses in 2025 |
| [Zendesk](https://www.zendesk.com/blog/customer-satisfaction-score/) | Many industries see 75% to 85% as good, and above 90% as exceptional | Its own guidance, with no dataset given |
| American Customer Satisfaction Index, [report republished on Webull](https://www.webull.com/news/15950590247158784) | 75.5 out of 100 for the third quarter of 2026 | A US index of its own. It isn't the share of 4s and 5s |

So the tailoring shop's 79.3% is average for Survicate, below average for Simplesat and good for Zendesk.

Why don't they agree? Each survey company can only count its own customers, and those customers ask about different things. Survicate's set includes ratings of websites, products and overall experience. A survey that follows a helpful chat with a real person tends to get kinder answers than a pop-up in the middle of a web page. Survicate's own numbers hint at that: surveys on their own page or link had a median of 86.2%, and pop-up widgets had 70.1%.

The last row is there because it gets quoted a lot. If somebody says "the national average is 75", they probably mean this index, and you can't hold it against your survey percentage.

### CSAT scores by industry

Survicate also splits its 2025 data by industry:

| Industry | Median CSAT | Middle half of surveys |
|---|---|---|
| Manufacturing and logistics | 93.0% | 83.3% to 97.0% |
| Retail and wholesale | 84.2% | 72.7% to 91.8% |
| Agency and consulting | 82.8% | 65.7% to 92.5% |
| Education | 82.6% | 68.3% to 91.3% |
| Financial services | 80.9% | 67.2% to 90.2% |
| Software (SaaS) | 77.8% | 62.1% to 88.1% |
| Media and marketing | 69.9% | 42.2% to 81.0% |

Look at the last column before the middle one. In software, a company at 62% and another at 88% both sit within the normal range. That's how much these scores vary, even between businesses that look alike.

If you want one rule of thumb for support surveys on a 5-point scale, here's ours. Under 70%, something's going wrong often enough that you'll find it by reading ten low ratings. From 80% to 90%, you're doing well and the comments matter more than the score. Above 95%, check that unhappy people are being asked at all.

## How Many Ratings Do You Need?

A score from a handful of people jumps around for no reason. Statisticians have a way to show how much, called a confidence interval. It's the range your real score is likely to be in, if you could ask everybody.

This is what an 80% score could really mean:

| Ratings you have | Good ones | Your real score is probably between |
|---|---|---|
| 10 | 8 | 49% and 94% |
| 25 | 20 | 61% and 91% |
| 50 | 40 | 67% and 89% |
| 100 | 80 | 71% and 87% |
| 200 | 160 | 74% and 85% |
| 400 | 320 | 76% and 84% |

(We used the Wilson method at 95%, if you'd like to check it.)

With 10 ratings, 80% might be a great month or a coin toss. If this week shows 84% and last week showed 76%, from 25 people each, nothing has necessarily changed. Please don't ask anyone to explain it in a meeting.

For a small business the fix is patience. Look at a rolling three months, and use the weekly view only to find comments worth answering.

## Who Isn't in Your Score?

The tailoring shop sent 290 surveys and got 58 back, so its response rate is 58 ÷ 290 × 100 = 20%. The other 232 people said nothing.

You can't know what they think, but you can check if some groups are missing:

- **Customers who gave up.** If the survey only goes out when a conversation is solved, someone who stopped replying in frustration is never asked.
- **One channel.** Perhaps chat gets a survey and email doesn't.
- **People your team skipped.** If staff can choose who gets a survey, the grumpy ones have a way of being forgotten.

Always write the response rate next to the score. "79% from 58 people, 20% answered" is an honest sentence. If the rate falls from 20% to 8%, treat the new score as a new measurement.

## Is Your CSAT Score Good? A Quick Check

Run through these with your own report:

::checklist Before you judge your score
- It counts 4s and 5s out of all ratings, the same way every month
- There are at least 100 ratings behind it, or you're looking at three months together
- The survey goes to every solved conversation, whoever answered it
- You know the response rate
- You've compared it with your own earlier score first, and a benchmark second
- You've read the comments behind the 1s and 2s
::end

The tailoring shop's three-month score was 74%, then 77%, then 79.3%. That's a business getting better. If it had gone 88%, 84%, 79.3%, the same number would be a warning. This is why the direction tells you more than the level does.

To share it, you can borrow this:

::copy A CSAT line for your monthly report
CSAT: {{score}}% from {{number}} ratings ({{response rate}}% answered). Last three months: {{score}}%, {{score}}%, {{score}}%.
Most common reason for a low rating: {{reason}}.
What we're doing about it: {{one change}}, by {{date}}.
::end

## What Moves a CSAT Score Up or Down?

Some of it is your team: how long people wait, whether the first answer works, how kind the reply feels when the answer is no.

A good part isn't. Late parcels, a price increase and a confusing return policy all end up in support ratings, because support is where people get to say something. When the score drops, sort the low ratings by reason before you talk to anyone about their tone. [How to Improve Your CSAT Score](/blog/how-to-improve-your-csat-score/) shows how to do that with a worked example.

There's a third kind of change, and it comes from the survey itself. Moving it from email to chat, changing "satisfied" to "happy" or going from five faces to a thumb will all shift the result. If you change the survey, start a new line on the chart.

## Your CSAT Score in MagpieReply

In MagpieReply, our shared inbox with an AI agent, the [satisfaction survey](/features/surveys/) uses the usual method: ratings from 1 to 5, with 4 and 5 counted as good. The report shows the score for the dates you choose, how many people answered and every comment, by teammate, inbox and team. Chats solved by our AI agent get the same survey, so it can't hide.

There's no benchmark against other companies in there, and after reading this far you may not miss it.

::magpie See the score and the reasons | Every rating and comment is linked to its conversation, on every plan. | /features/surveys/ | See surveys

## Conclusion

A CSAT score is a simple share: good ratings out of all ratings. Around 80% is typical, 90% is strong, and your own last three months are the fairest judge of both.

This week, find out how many ratings your score is built on and how many surveys you sent. Those two numbers will tell you how seriously to take the third. And if it turns out you're at 79 and climbing, go ahead and be pleased.

## FAQ

### What does CSAT stand for?
Customer satisfaction score. Some people say "customer satisfaction" and use CSAT for the survey as well as the number.

### Is 75% a good CSAT score?
It's a bit under the middle in Survicate's 2025 data, where the median was 80%, and inside the normal range for most industries. If you were at 68% last quarter, it's a good result for you.

### Can a CSAT score be 100%?
Yes, and with few ratings it happens often. Ten out of ten is 100%. If you see it with hundreds of ratings, check that every customer gets the survey.

### Does a 3 count as satisfied?
Normally it doesn't. On a 5-point scale, only 4 and 5 count as good. A 3 still goes into the total, so it lowers the score.

### What's the difference between CSAT and NPS?
CSAT is about one experience. NPS asks how likely people are to recommend your whole company. We compare them in [CSAT vs NPS](/blog/csat-vs-nps-which-should-you-track/).

## Related Posts

- [30 CSAT Survey Questions You Can Copy](/blog/csat-survey-questions-you-can-copy/)
- [How to Improve Your CSAT Score](/blog/how-to-improve-your-csat-score/)
- [CSAT vs NPS: Which Should You Track?](/blog/csat-vs-nps-which-should-you-track/)
- [How to Measure Customer Service Performance](/blog/how-to-measure-customer-service-performance/)
- [Best CSAT Survey Software](/blog/best-csat-survey-software/)
