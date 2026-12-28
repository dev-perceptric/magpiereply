---
title: Drift Migration Plan for January 2027 (Week by Week)
desc: Drift retires on January 31, 2027. A week-by-week Drift migration plan for January, with what to export, what to replace it with, and emails to copy.
keyword: drift migration
kind: guide
topic: 96
group: Switch tools
published: 2026-12-26T18:00-05:00
checked: 2026-12-26
updated: 2026-12-28
---
If you're reading this in the first week of January, you have about four weeks. That's enough, as long as you don't spend three of them comparing tools.

Salesloft is [retiring Drift on January 31, 2027](https://help.salesloft.com/s/article/Drift-Sunset-FAQ). The 31st is a Sunday, so your last working day with it is Friday the 29th. And if your contract ends before that, your access ends with it. There's no "renewal" to think about anymore, only the date.

This is a plan for getting out in time. It covers what to save, what to put in its place, and what to do in each week of January. There's also a short version at the end for anyone who found this on the 25th.

::answer
To move off Drift, ask Salesloft for your data export first, then write down your playbooks, choose a replacement by mid-January, test it on one page, and swap the code on your whole site before Friday, January 29, 2027.

- **Week of January 4:** find your contract date and request the export
- **Week of January 11:** choose the new tool
- **Week of January 18:** set it up and test it on one page
- **Week of January 25:** switch the whole site and remove Drift
- **After January 31:** check your links, forms and reports
::end

## The Drift Dates You Need to Know

| Date | What happens |
|---|---|
| The day your contract ends | If it's before January 31, your access stops that day |
| Sunday, January 31, 2027 | Drift stops. That includes the chat widget, Drift Email and custom API integrations |
| Friday, April 30, 2027 | Last day to request an export, for contracts that ran past January 31 |
| Saturday, May 1, 2027 | All remaining data is deleted |

The April date looks like a safety net. I wouldn't use it as one. It only covers contracts that run past the end of January, and by then the people you'd be emailing will have a lot of similar emails.

## Before You Start: What Was Drift Doing for You?

This question decides which tool you need, so spend half an hour on it. Open your Drift reports for the last three months and sort the chats into groups.

Say you had 600 chats a month and they break down like this:

- 60 ended in a booked meeting
- 340 were questions about the product, the price or integrations
- 200 were existing customers who needed help

It's common to think of Drift as "the thing that books meetings". In this example it books meetings one time in ten. The other nine are people with a question, and a third of all chats are support. You'd want a tool that answers well, plus a calendar link.

If your numbers are the other way around and those meetings are your pipeline, then booking and routing come first and the rest is a bonus.

## Week of January 4: Get Your Data Out

**Monday: find your end date.** Look for the contract, or ask whoever pays the invoice. If the date is January 15, everything below moves up by two weeks.

**Also Monday: ask for the export.** Requests go to your account manager or to Salesloft Support. Send it before you do anything else, since you don't know how long the line is.

::copy Email to Salesloft
Hi {name},

We'd like a full export of our Drift data before the service is retired on January 31.

Please include all conversations with their full message text, contacts with their attributes, and meetings. Our organization is {company}, and our contract ends on {date}.

Could you confirm when we'll get it and in what format? And could you let me know if anything can't be included?

Thank you,
{your name}
::end

**Tuesday and Wednesday: export what you can yourself.** Salesloft has [a guide to exporting content](https://help.salesloft.com/s/article/Drift-Exporting-Content-Before-Leaving-Drift). In short:

- **Contacts:** build a segment, open its members and export a CSV. It's sent to you by email.
- **Reports:** chats, meetings and calls each have a CSV export. Choose the longest period you can.
- **Conversations:** the chat export doesn't include what people wrote. That's why you asked Salesloft for the text.

Menu names can differ in your account, so don't worry if a button is somewhere else.

**Thursday: write down your playbooks.** They don't transfer to any tool as a file. Take a screenshot of each one that got real traffic, and copy the questions into a document. "How big is your team?" and "What are you using today?" took somebody months to get right, and they'll work anywhere.

**Friday: make a list of every place Drift lives.** This is usually longer than people expect:

::checklist Where to look for Drift
- The widget code on your website, and in your tag manager
- Landing pages made in Drift
- Fastlane code on your forms
- Drift links in email signatures, ads and social profiles
- Calendar links from Drift that reps send to people
- Drift Email, if you use it
- Integrations that send leads to your CRM or Slack
- Translation code for other languages
::end

## Week of January 11: Choose a Replacement

You have one week for this, so look at three tools and not ten.

Salesloft points its customers to a company called [1mind](https://www.1mind.com/use-cases/website-inbound). It's a referral. Nothing moves across on its own, and you're free to go somewhere else.

| If most of your chats are... | Look at | Good to know |
|---|---|---|
| Booked meetings from target accounts | Qualified, 1mind | Both go through sales, so call on Monday |
| Leads you keep in HubSpot | HubSpot | Live chat is on the free plan |
| A mix of sales and support | Intercom | From $19 a seat billed yearly for new customers, plus $0.99 per AI outcome |
| Product and pricing questions | MagpieReply, Crisp | Set up on your own, no sales call |
| Hardly any chats at all | tawk.to | Free |

We go through these properly in [Drift Alternatives for Teams That Need to Move](/blog/drift-alternatives-for-teams-that-need-to-move/).

Ask each one the same four questions, and write the answers down:

1. Can we be live by January 27?
2. How does a lead get to the right rep, and how fast?
3. Does it connect to our CRM today, or is that planned?
4. What will it cost with our number of chats?

If a vendor can't say yes to the first one, that doesn't rule them out. It means you need a bridge, which is a simple chat tool for February while the big one is being set up. That's a perfectly good plan, and a lot calmer than signing a one-year contract on January 28.

Decide by Friday the 15th.

## Week of January 18: Set It Up and Test It

Monday is a holiday in the US (Martin Luther King Jr. Day), so you may have four days.

**Set up the basics.** Add your team, business hours, the look of the chat window, and what happens at night. People forget that last one. A visitor at 11 p.m. should get an answer, or at least a way to leave an email address.

**Bring in your content.** If the new tool uses AI, it'll read your website and docs. Before that, read your pricing page yourself. Drift said what your playbook told it to say. An AI agent says what your pages say, so an old price on a forgotten page can end up in a chat.

**Bring in your contacts,** but only the useful ones. Three years of anonymous visitors aren't worth moving.

**Rewrite your two best playbooks.** Not all fourteen. A playbook that used to be six buttons can often become one instruction, such as: "If someone asks about pricing for more than 50 people, answer the question first, then ask for their work email and team size, and pass it to sales."

**Put it on one page.** Choose one with real traffic, such as pricing, and take Drift off that page. Then be a difficult visitor. Ask something it can't know. Ask for a discount. Ask for a person. Do it from your phone too.

By the end of the week you want to have seen ten real chats go all the way through, and a lead arrive where your reps will see it.

## Week of January 25: Switch Everything

This is the week it becomes real. Try to be finished by Wednesday, so you have two days for surprises.

- **Monday:** fix what the test page showed you. Tell sales and support what's changing.
- **Tuesday morning:** put the new chat on the whole site and remove the Drift code in the same change. Avoid having both, even for a day. Check a few pages in a private window.
- **Wednesday:** go through Friday's list from the first week. Swap the links in ads, signatures and emails. Replace the Drift landing pages.
- **Thursday:** turn off your Drift playbooks and answer whatever chats are still open.
- **Friday the 29th:** open your export and check it. Count the contacts. Read five conversations. If something is missing, today is the day to say so.

::copy Message to your sales team
Drift is switched off on our site from Tuesday. New chats now arrive in {new tool}, and you'll get a notification in {place}.

Please do two things today: replace the Drift link in your email signature with {new link}, and check that you can log in.

If you're in the middle of a chat with someone in Drift, move it to email before Thursday.
::end

## After January 31: Clean Up

In the first week of February, search your website's code for the word "drift" once more. Leftover code won't talk to anyone, but the browser may still try to load it.

Then look at your lead numbers after two weeks. Compare them with the same weeks before the switch, and compare meetings and qualified leads, not the number of chats. A new tool often gets more chats or fewer, and that alone tells you very little.

If you signed up for something as a bridge, put a date in the calendar for the real decision. Bridges have a way of becoming permanent.

## If You Only Have a Week Left

It's January 25 and you've done nothing. It happens. Here's the shortest version that still protects you:

1. **Today:** send the export email above and download your contacts and reports.
2. **Today:** screenshot your top three playbooks.
3. **Tomorrow:** sign up for a chat tool you can start by yourself. Free is fine.
4. **Wednesday:** put it on the site and remove Drift.
5. **Thursday:** replace the links in ads and signatures.
6. **February:** take your time and choose properly.

You'll lose some routing and some polish for a few weeks. You won't lose your data, and visitors will still have someone to talk to.

## Where MagpieReply Fits

This is our tool, so here's when it's a good replacement and when it isn't.

It fits if most of your Drift chats are questions. Magpie, our AI agent, reads your website and docs and answers from them. A second model checks each reply against those pages before it goes out. When somebody looks like a buyer, Magpie asks the questions you've given it and passes the conversation to a rep, with a note about what the person wants. Support questions land in the same inbox, so that third of the chats is covered as well.

It isn't the right choice if you need meetings booked. Magpie doesn't do that. A rep can send a calendar link, but the agent won't put anything in a calendar. HubSpot isn't connected yet either. It's on the way, and until then you can send leads on with a webhook. If either one is a must, go with HubSpot, Qualified or 1mind.

You can set it up without talking to us, which helps in a month like this one. It's free for 14 days with no card, then from $49 a month with unlimited teammates. Your contacts come in by CSV, so the file you exported in the first week is what you need.

::magpie Replace the chat, keep the conversations | An AI agent and a shared inbox for sales and support, with every reply checked first. | /product/ | See what's included

## Conclusion

The order matters more than the tool. Data first, because it gets deleted. Then the playbooks, because nobody remembers them. Then choose, test on one page, and switch before the last weekend.

If you do one thing after closing this tab, send that email to Salesloft. It takes three minutes, and it's the only step here that depends on somebody else.

## FAQ

### When exactly does Drift stop working?
On January 31, 2027, according to Salesloft, or on the day your contract ends if that's sooner. Dates like this can change, so check the [Drift FAQ](https://help.salesloft.com/s/article/Drift-Sunset-FAQ) again before you plan your last week.

### Can I import my Drift playbooks into another tool?
We haven't found a tool that says it can. Copy the questions and the routing rules into a document and rebuild the ones that brought in leads.

### Do I have to move to 1mind?
No. Salesloft refers customers there, but it's a separate company with its own contract and setup.

### What happens to my Drift data after the shutdown?
If your contract ran past January 31, it's kept offline and you can request it until April 30, 2027. On May 1 it's deleted for good.

### How long does a Drift migration take?
For a simple chat widget, a day or two. With routing, a CRM connection and several playbooks, plan on three to four weeks, and most of that is choosing and testing.

## Related Posts

- [Drift Alternatives for Teams That Need to Move](/blog/drift-alternatives-for-teams-that-need-to-move/)
- [Best AI Agents for Sales Teams](/blog/best-ai-agents-for-sales-teams/)
- [How to Qualify Leads With a Chatbot](/blog/how-to-qualify-leads-with-a-chatbot/)
- [How to Capture Leads From Website Chat](/blog/how-to-capture-leads-from-website-chat/)
- [How to Add an AI Chatbot to Your Website](/blog/how-to-add-an-ai-chatbot-to-your-website/)
