---
title: How to Switch From Freshdesk to MagpieReply
desc: How to switch from Freshdesk to MagpieReply: what the built-in importer moves, what to export first, how to handle archived tickets, and when to cancel.
keyword: how to switch from freshdesk
kind: guide
topic: 292
group: Switch tools
published: 2027-04-22T14:10-04:00
checked: 2026-12-31
---
Good news first: your old tickets can come with you.

MagpieReply, which we make, has an importer for Freshdesk. You paste in a key, choose what to bring, and it copies your customers and conversations in the background while you get on with your day.

What it can't copy is the way your team works. The saved replies, the automations and that one rule that sends invoices to Priya all have to be set up again. The good part is that you'll probably find half of them aren't needed anymore.

This guide goes through the move in order, including three Freshdesk details that are easy to miss: archived tickets, the 30-day notice, and what to do with your API key afterward.

::answer
To switch from Freshdesk to MagpieReply, take a full account export, then run the importer under Settings > Data > Import with your Freshdesk address and API key. Rebuild the canned responses and rules you still use, start the AI in Draft mode, and move your email over last. Give Freshdesk written notice at least 30 days before your term ends.

- **The importer brings:** contacts, ticket conversations and private notes
- **You set up again:** canned responses, automations, teams and help articles
- **It stays behind:** attachments, SLA settings, reports and marketplace apps
::end

## Who Should Stay With Freshdesk?

Please read this part before you move anything. Freshdesk covers a lot of ground, and some of it has no match in MagpieReply.

- **You promise response times in contracts.** Freshdesk has SLA policies, which are timers that warn you before a deadline. We don't have those yet.
- **Your customers log in to follow their tickets.** We have no ticket portal.
- **You need a vendor with security certifications.** We don't list any, and MagpieReply must not be used for patient information.
- **You answer store orders from the ticket.** Shopify isn't connected in MagpieReply yet.

If one of those is part of your day, stay, or look through our [Freshdesk alternatives](/blog/freshdesk-alternatives-for-growing-teams/) for a closer match.

The switch suits teams that mostly answer email and chat, want an AI to help, and have started to feel the per-person price.

### A quick price check

Here's an invented team: four agents on Freshdesk Pro, paying monthly, with 300 AI sessions a month.

| | Freshdesk Pro | MagpieReply Growth |
|---|---|---|
| Team | 4 × $66 = $264 | Unlimited people |
| AI | 3 packs × $49 = $147 | 1,000 AI conversations included |
| Total a month | $411 | $149 |

Freshdesk gives you 500 AI sessions once at the start, so your first months would cost less than this. Paid yearly, Pro drops to $55 per agent. The two companies also count differently: a Freshdesk email session lasts 72 hours and a chat session 24, while one of our AI conversations covers seven days. The prices come from [Freshdesk's pricing page](https://www.freshworks.com/freshdesk/pricing/), and we go deeper in our [Freshdesk pricing guide](/blog/freshdesk-pricing/).

## What Moves and What Doesn't

| In Freshdesk | In MagpieReply | How it gets there |
|---|---|---|
| Contacts | Contacts with name, email and phone | Importer |
| Tickets with replies | Resolved conversations | Importer |
| Private notes | Private notes | Importer |
| Ticket number, status, priority | Details saved on the conversation | Importer |
| Attachments | A line saying how many were skipped | Save the ones you need |
| Archived tickets | Check a few after the import | See step 1 |
| Solution articles | Help center, or a source for the AI | Copy, or let the AI read the pages |
| Canned responses | Canned responses | By hand |
| Automations | Automation rules | By hand |
| Groups | Teams | By hand |
| SLA policies, reports, apps | No match | Export what you'll need |

All imported conversations arrive as resolved, including the ones that were open in Freshdesk. So you'll finish open tickets where they started. We'll come back to that in step 6.

## Step 1. Take Your Own Backup

An importer is handy, but a backup is what lets you sleep. There are two kinds of export in Freshdesk, and only one is complete.

**The ticket export** gives you a spreadsheet with one row per ticket. According to [Freshdesk's help page](https://support.freshdesk.com/support/solutions/articles/225158-how-do-i-export-my-tickets-from-freshdesk-), it leaves out the full conversations and the archived tickets.

**The account export** has much more: tickets, articles, forums and customers, in XML files. XML is a format made for computers, so it isn't pleasant to read, but everything's searchable. Only an Account Administrator can start it, under [Admin > Account > Account Details > Export data](https://support.freshdesk.com/support/solutions/articles/225487-how-do-i-export-my-helpdesk-data-).

Run both. The spreadsheet is for quick lookups, and the account export is for the day somebody asks for a whole conversation from three years ago.

### Look out for archived tickets

Freshdesk [archives closed tickets](https://support.freshdesk.com/support/solutions/articles/212901-ticket-archiving) after 120 days without activity. They move to a separate view and become read-only. In an account that's a few years old, that may be most of your history.

We haven't been able to confirm that archived tickets come through our importer. So before you count on it, write down the numbers of five old ones from the Archive view. After the import, search for those five. If they're missing, your account export is the record to keep.

## Step 2. Get MagpieReply Ready

Sign up for the 14-day trial and do these four things before you import anything:

1. Invite your team. Every plan has unlimited teammates, so nobody has to share a login.
2. Create your teams, to match the Freshdesk groups you still use.
3. Create the labels you want, and keep the list short.
4. Tell the AI agent, Magpie, what your business does and what it should never answer.

Then give Magpie something to read. If your Freshdesk articles are on a public page, add that address as a website source. It reads up to 50 pages from each of five websites and checks them every day. That works while Freshdesk is running. Those pages will go away when your account closes, so copy the articles into MagpieReply's own help center before then.

Thirty articles is an afternoon of copying. Do the ten most-read ones first. You'll probably meet a few that describe a product you stopped selling, and those can stay where they are.

## Step 3. Run the Freshdesk Importer

You'll need an API key, which is a long password that lets one program read data from another. In Freshdesk, click your profile picture, open Profile Settings and [look for the key on the right](https://support.freshdesk.com/support/solutions/articles/215517-how-to-find-your-api-key).

The key sees exactly what its owner sees. If you use the key of an agent who can only open billing tickets, you'll import billing tickets. Use an administrator's.

Then, in MagpieReply:

1. Go to **Settings > Data > Import** and choose Freshdesk.
2. Enter your Freshdesk address, such as yourcompany.freshdesk.com, and the key.
3. Choose contacts, conversations or both.
4. Start it. It runs in the background, one import at a time.

Conversations land in new inboxes with names like "Freshdesk Import - Email", so they stay apart from new messages. If something is skipped, you can download the list as a file and see why.

One limit matters for bigger accounts: the importer reads up to 30,000 tickets and then stops with an error. If you have more, write to us at hello@magpiereply.com before you start, and keep the account export as your full record.

### Check the import before you trust it

::checklist Freshdesk import check
- Compare the number of contacts in both tools
- Open ten conversations from different months and read them to the end
- Find one with a private note and confirm it's still private
- Search for the five archived ticket numbers you wrote down
- Open a conversation that had an attachment, and save the file from Freshdesk if you need it
- Download the list of skipped items and read the reasons
::end

## Step 4. Rebuild What You Still Use

Canned responses and automations have to be made again. Before you do, ask each person on the team one question: "Which five saved replies did you use last week?" Build those. In a team of four that's 20 at most, and often fewer, because people choose the same ones.

For automations, write each rule as a sentence first. It makes the pointless ones easy to spot.

::copy Automation rules to move
When: {what happens, e.g. a new email arrives}
If: {condition, e.g. the subject contains "invoice"}
Then: {action, e.g. assign to the Billing team}
Who would miss it: {name}
Keep, change or drop: {choice}
::end

If nobody would miss it, drop it. In MagpieReply, rules can assign, label, set a priority, send a reply, snooze, resolve or call a webhook. Our guide to [automating repetitive questions](/blog/how-to-automate-repetitive-customer-questions/) has examples if you'd like a fresh start.

## Step 5. Let the AI Draft Before It Answers

Set your new inbox to Draft. Magpie writes a reply, your team reads and sends it, and customers only ever hear from a person. Those replies are free, because we only count conversations where the AI answers by itself.

Correct what's wrong in the source as you go. If a draft gets the delivery time wrong, fix the help article and the next draft will be right.

When you'd like it to answer alone, you run a test: Magpie answers at least ten questions your team has already handled from its drafts, and 90% have to pass. Your imported Freshdesk tickets don't count for this, since Magpie didn't draft those replies. A week or so of Draft mode normally gives you enough.

## Step 6. Move Your Email and Chat

Choose a calm morning. Friday afternoon is a bad idea for all the usual reasons.

1. **Forward your support address** to the new MagpieReply inbox, and stop the old forwarding to Freshdesk.
2. **Send a test** from a private email account. Reply to it, and reply again as the customer.
3. **Swap the chat widget.** Remove the Freshdesk one from your site and add ours.
4. **Finish open tickets in Freshdesk.** Customers with an open ticket keep getting answers there until it's closed.

Tell the team about the split, or somebody will spend ten minutes looking for a ticket in the wrong place.

::copy Message to the team on switch day
From today, new emails and chats come into MagpieReply.

Tickets that are already open stay in Freshdesk. Please finish them there, and don't start new ones.

Tickets from before {import date} are in MagpieReply too, in the inboxes that start with "Freshdesk Import". Anything newer is still in Freshdesk.

Can't find something? Ask {name}. Freshdesk closes on {date}.
::end

## Step 7. Cancel Freshdesk and Clean Up

[Freshworks' terms](https://www.freshworks.com/terms/) ask for written notice at least 30 days before your current term ends. Cancel later than that and you may pay for another term. They also say you can't reduce the number of agents in the middle of a term, so put the date in your calendar the day you decide to switch.

::checklist Before Freshdesk closes
- The account export is downloaded, and somebody has opened it
- The last open ticket is closed
- Help articles are copied, and links on your website point to the new ones
- Nothing else uses the API key, such as a report or a form
- The key you gave us has been reset
- Notice has been sent, and you have a confirmation
::end

About the key: resetting it is a good habit whenever a tool no longer needs access. Freshdesk warns that a reset also cuts off any other app that uses the same key, so check that first.

## How Long Does It Take?

For a small team, plan on two to three weeks. The hands-on part is only a few days.

| When | What you do |
|---|---|
| Days 1 and 2 | Backup, trial, teams and labels, import |
| Days 3 to 5 | Check the import, copy articles, rebuild replies and rules |
| Week 2 | Move email and chat, work in Draft mode |
| Week 3 | Close the last old tickets, and send notice if you haven't yet |

If your Freshdesk term ends in 40 days, send the notice first and do the rest after.

::magpie See your new inbox before you move | Invite the team, connect one test address and look around. It's free for 14 days, with no card. | /inbox/ | See the shared inbox

## Conclusion

Moving from Freshdesk is easier than most help desk moves, because the conversations can travel. Your job is to back up, check the import with your own eyes, and bring only the replies and rules people really use.

Start with the account export today, even if you haven't decided yet. It's a few clicks, it costs nothing, and it's good to have wherever you end up. If you get stuck on the import, write to us. We'd love to help you get your history across.

## FAQ

### Can I import Freshdesk tickets into MagpieReply?
Yes. The importer copies contacts and ticket conversations, with private notes, using your Freshdesk address and an API key. Tickets arrive as resolved conversations. Attachments aren't copied.

### Will my customers notice the switch?
They'll see the same email address and a different chat widget. Someone with an open ticket carries on in the old conversation until it's finished.

### Does it work with Freshdesk Omni?
The importer reads tickets from a Freshdesk address. If you also use chat or phone history in Omni, import a small part first and check what arrives, because we can't promise that all of it does.

### Can we use both tools for a while?
Yes, and we'd suggest it for a week or two. Keep new messages in one tool only, so that nobody answers a customer twice.

### What happens to my Freshdesk knowledge base?
Magpie can read the public pages as long as they're online. Copy the articles into your MagpieReply help center before Freshdesk closes, and then update the links on your site.

## Related Posts

- [Freshdesk Alternatives for Growing Teams](/blog/freshdesk-alternatives-for-growing-teams/)
- [Freshdesk Pricing](/blog/freshdesk-pricing/)
- [How to Switch From Zendesk to MagpieReply](/blog/how-to-switch-from-zendesk-to-magpiereply/)
- [How to Create a Help Center](/blog/how-to-create-a-help-center/)
- [How to Train an AI Agent on Your Help Center](/blog/how-to-train-an-ai-agent-on-your-help-center/)
