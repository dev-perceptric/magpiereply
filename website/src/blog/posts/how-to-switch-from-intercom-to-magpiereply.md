---
title: How to Switch From Intercom to MagpieReply (Step by Step)
desc: What moves from Intercom to MagpieReply, what you rebuild by hand, and a two-week plan to switch your chat, email and AI agent without losing a customer.
keyword: how to switch from intercom to magpiereply
kind: guide
topic: 94
group: Switch tools
published: 2027-01-16T10:40-05:00
checked: 2026-12-26
---
Nobody wakes up excited to change their help desk. There are years of conversations in there, a bubble on every page of your site, and that one workflow a former colleague built and nobody dares to touch.

We make MagpieReply, so of course we'd like you to switch. But a guide that hides the hard parts would only get us an angry email in week two. So this one tells you what comes over by itself, what you'll be copying by hand, and what we simply don't have.

For a team of up to 10, plan on about two weeks. Most of that is running both tools side by side while you watch.

::answer
To switch from Intercom to MagpieReply, import your contacts and conversations with the built-in Intercom importer, let Magpie read your help articles, then rebuild saved replies, rules and teams by hand. Run Magpie in Draft mode for a week or two, move email and chat over one at a time, and cancel Intercom last.

- **Comes over:** contacts, past conversations, published articles (for the AI to read)
- **By hand:** macros, workflows, tags, teams, your public help center
- **Doesn't come over:** attachments, custom attributes, Fin's settings, reports
::end

## Should You Switch From Intercom at All?

Let's start with the people who shouldn't.

Stay with Intercom if Fin finishes real tasks for you, like changing a subscription or canceling an order in another system. Magpie can look things up in Stripe and Linear (that's in early access), and it can't change anything there. Stay as well if your work depends on product tours, or on a long list of connected apps. [Our comparison page](/compare/intercom/) says where Intercom is ahead, and it's still true after you've read this.

The switch makes sense when you mostly use the inbox, the chat bubble and AI answers, and the bill has grown past what that's worth. For example, say you have 5 people on Intercom's Advanced plan and Fin gets 500 outcomes a month:

| | Intercom | MagpieReply Growth |
|---|---|---|
| Seats | 5 x $85 = $425 | Included, up to 10 |
| AI | 500 x $0.99 = $495 | Included, up to 1,000 conversations |
| Total a month | $920 | $149 |

Intercom's seat price is the yearly-billed one, and ours is the monthly one. The AI columns count different things (outcomes there, conversations Magpie replied in here), so check your own numbers. If Fin is involved in 2,000 conversations a month, our extra 1,000 would add $100.

There's another thing some teams are weighing. Intercom renamed itself Fin in May 2026, and Salesforce completed its purchase that September. Your account keeps working. Still, if you've got a renewal coming up, it's a good moment to look at what you use.

## What You Can Move From Intercom to MagpieReply

| In Intercom | In MagpieReply | How |
|---|---|---|
| Contacts | Contacts | Importer: name, email, phone and ID |
| Custom attributes | Custom attributes | CSV file |
| Conversations | Resolved conversations, with their dates | Importer |
| Internal notes | Private notes | Importer |
| Attachments | Not moved | Download the ones you need |
| Tags | Labels | Create by hand |
| Public articles | Sources for Magpie | Article import, updated daily |
| Help center | Help center on your domain | Copy by hand |
| Macros | Canned responses and macros | Copy by hand |
| Workflows and rules | Automation rules | Rebuild by hand |
| Fin guidance and Procedures | Instructions and procedures | Rewrite by hand |
| Reports | Not moved | Export from Intercom |

It looks like a lot of "by hand". In practice it's an afternoon or two, because you won't want most of it. A five-year-old Intercom account might have 140 macros, and I'd be surprised if your team uses more than 20.

## Step 1: Take a Backup First

Do this even if you plan to use the importer. Backups are boring right up to the day you need one.

1. In Intercom, go to **Reports** and use the dataset export for a CSV of your conversation data. It has IDs, times and metrics, but [no message text](https://www.intercom.com/help/en/articles/2046229-export-your-conversations-data).
2. For the text, that same page explains the bulk export (up to 200 conversations at a time, as PDF or text) and the export to Amazon S3.
3. Export your contacts as a CSV, with the custom attributes you care about.
4. Take screenshots of your reports for the last 12 months. In March someone will ask if response times got better, and you'll want something to compare with.
5. Screenshot each workflow. You'll be reading these while you rebuild them.

## Step 2: Import Your Contacts and Conversations

The importer reads directly from Intercom, so it needs an access token. You get one by creating an app for your own workspace in Intercom's Developer Hub. The token is under [Configure, then Authentication](https://developers.intercom.com/docs/build-an-integration/learn-more/authentication/). It opens your whole customer list, so treat it like a password, and delete the app when you've finished.

Then, in MagpieReply:

1. Go to **Settings > Data > Import** and choose Intercom.
2. Paste the token.
3. Pick contacts, conversations, or both. I'd do both in one go.
4. Start it and go have lunch. It runs in the background and shows its progress.

Your old conversations arrive as resolved, with their original dates, in separate inboxes named after where they came from, such as "Intercom Import - Email". That keeps them out of your team's daily list and still searchable. If a contact already exists with the same email or phone number, the importer matches them, so you don't end up with two of everybody.

Here's what you'll notice is different:

- **Files are missing.** Where there was an attachment, you'll see a line saying it was skipped.
- **Formatting is plain.** Bold text, buttons and layouts turn into simple text.
- **Old replies aren't tied to your teammates' new accounts.** You can read what was said, but it won't count in anyone's numbers.
- **Very long conversations can be cut short.** The importer lists the ones it couldn't fully bring in, along with anything else it skipped, in a CSV you can download.

For custom attributes like plan or company size, use **Contacts > Import contacts** with your CSV. Create the labels and custom attributes in MagpieReply first. A row with a label that doesn't exist yet will be rejected.

## Step 3: Give Magpie Something to Read

Fin has been reading your articles, and Magpie needs them too. Under **AI Agent > Train > Content**, connect Intercom to bring in your published articles, up to 500, checked again every day. Or point Magpie at your website, and it'll read up to 50 pages.

There's a catch here that I'd rather you hear now. Those articles are something for Magpie to read. They don't become a public help center in MagpieReply, and they stay linked to Intercom. If you close Intercom, the source goes with it.

So if your help center lives in Intercom, copy the articles into MagpieReply's help center before you cancel. Do the 20 most-read ones first. Your article addresses will change, so make a list of old and new links, and update the ones in your emails, your app and your footer.

While you're copying, read them. You'll find a price from 2023 in there somewhere. An AI that quotes your articles will quote that one too.

## Step 4: Rebuild Only What You Use

This is the step where people lose a week, because they try to make the new tool look exactly like the old one. Try it the other way around. Start with nothing and add things when somebody asks for them.

- **Teams and people:** invite everyone, create teams, set business hours.
- **Saved replies:** copy your top 20. In MagpieReply you type a slash and the short name to use one.
- **Rules:** most small teams need three to five. For example: "if the message contains *invoice*, assign it to Billing", or "if it's from our VIP list, set priority to high".
- **AI instructions:** don't paste Fin's guidance as it is. Read it and keep the lines that are still true. If you used Procedures in Fin, the simple ones can become procedures in MagpieReply (early access, on Growth), as long as no step has to change something in another system.

::checklist Before you connect a real customer
- Contacts and conversations imported, and the skipped list checked
- Backup saved somewhere that isn't Intercom
- Top 20 articles copied and read
- Top 20 saved replies added
- Teams, business hours and three to five rules in place
- Everybody has logged in once
::end

## Step 5: Run Magpie in Draft Mode

Now connect one channel. Email is usually the easier one, since customers don't see any change. You can sign in with Google or Microsoft, or connect any mail server.

Set that channel to **Draft**. Magpie writes the reply, and a person reads it, fixes it and sends it. Every draft shows its sources and has already been through a check against them, so your team can see quickly where an answer came from.

After a week or so, read the drafts your team changed the most. There will be a pattern. Usually it's one missing article, and you write it, and then a whole type of question gets better.

Before a channel can go to **Auto**, where Magpie sends by itself, it has to pass a replay test: 90% or better on at least 10 past replies. One detail to plan around: the test uses replies your team sent from Magpie's drafts, so the conversations you imported from Intercom don't count. That's why the draft week isn't optional.

## Step 6: Swap the Chat Bubble

Two chat bubbles on one page is a funny sight and a bad idea. Customers will use both.

Pick a quiet morning and do it in this order:

1. Put the MagpieReply snippet on one page, such as your pricing page, and turn off the Intercom Messenger there.
2. Watch it for two or three days.
3. Switch the rest of the site, and your app if you have the Messenger inside it.
4. Keep an Intercom seat open for the conversations that started there. Finish them where they began.

If customers log in to your product, tell the ones you were in the middle of helping. Something short will do:

::copy Message for open conversations
Hi {name}, quick heads-up: we're moving to a new chat this week. I'll keep this conversation going by email so nothing gets lost. If you need us before then, just reply here or write to {support email}. Same people, new window.
::end

WhatsApp is slower. A number connected through Intercom has to be moved to its new home, so ask both sides how it works and how long it's offline before you pick a date.

## Step 7: Cancel Intercom

Not on the day you switch. Give it two weeks after the last customer conversation has moved, then check three things: your export opens, your help center links work, and nobody on the team has logged in to Intercom since Monday.

Look at your contract before you set a date. If you pay yearly, cancelling early may not get you any money back, so it can be smarter to time the move for the month before renewal. And delete the Developer Hub app with that access token while you're there.

## A Two-Week Plan

| Days | What to do |
|---|---|
| 1 | Backups, screenshots, access token |
| 2 | Import contacts and conversations, invite the team |
| 3 to 4 | Copy articles and saved replies, set up rules |
| 5 | Connect email in Draft mode |
| 6 to 9 | Send from drafts, fix articles |
| 10 | New chat on one page |
| 11 to 13 | Switch the rest of the site, run the replay test |
| 14 | Turn on Auto for one channel, if it passed |

If you have to skip something, skip the rules. If you're tempted to skip the draft week, don't.

::magpie Compare Intercom and MagpieReply | See what each one does better, line by line, before you move anything. | /compare/intercom/ | See the comparison

## Conclusion

Your contacts and your history come over with the importer. The rest is a clean-out you've probably been putting off anyway. Take the backup, copy the 20 articles people read, and give your team a proper week with drafts before Magpie answers anyone alone.

A good first step costs nothing: open Intercom and count how many of your macros were used last month. That number will tell you how big this job really is.

## FAQ

### Does MagpieReply import Intercom conversations?
Yes. The importer in Settings brings in contacts and conversations, with dates and internal notes. Attachments, formatting and tags don't come along.

### Will customers notice that we switched?
On email, no. On your website they'll see a different chat bubble, and logged-in customers won't see their old chats in it. A short message to people with open conversations covers it.

### Can I keep Intercom and only use Magpie?
No. Magpie works inside MagpieReply's own inbox. If you want a different AI on top of Intercom, look at our list of [Fin AI agent alternatives](/blog/fin-ai-agent-alternatives/).

### What does it cost to switch?
There's no import fee. MagpieReply is free during early access, then from $49 a month. The hidden cost is paying for Intercom during the overlap, so plan for about a month of it.

### How long does the import take?
It depends on how many conversations you have. It runs in the background, and you can keep setting up the rest while you wait.

## Related Posts

- [Intercom Alternatives for Small Support Teams](/blog/intercom-alternatives-for-small-support-teams/)
- [Fin AI Agent Alternatives](/blog/fin-ai-agent-alternatives/)
- [How to Train an AI Agent on Your Help Center](/blog/how-to-train-an-ai-agent-on-your-help-center/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [How to Set Up a Shared Inbox](/blog/how-to-set-up-a-shared-inbox/)
