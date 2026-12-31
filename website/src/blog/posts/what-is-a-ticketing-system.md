---
title: What Is a Ticketing System?
desc: A ticketing system turns each request into a record with a number, an owner and a status. Follow one ticket from start to finish and see if you need one.
keyword: what is a ticketing system
kind: guide
topic: 257
group: Help desk and shared inbox
published: 2027-04-05T09:10-04:00
checked: 2026-12-31
---
Ticket #1042 began at 6:50 on a Friday morning, when a restaurant owner named Hugo emailed a photo of a puddle.

His dishwasher was leaking, he had 90 lunch bookings, and the company that services his kitchen had 13 other problems open that day. Hugo's puddle still got fixed by 11:20. Nobody had to remember it, because it was written down in a place where forgetting is hard.

That place is a ticketing system. We'll walk you through #1042 from start to finish, since watching one ticket is the quickest way to understand all of them. Hugo and the service company are made up, but the steps are the ones most ticketing tools use.

::answer
A ticketing system is software that turns every request into a ticket: a record with its own number, owner, status and history. The ticket stays open until the work is done, so your team can see what's waiting, who has it and what's been said.

- Customers can keep emailing you. The system creates the tickets.
- "Help desk" and "ticketing system" often describe the same product.
- You'll feel the need once requests last longer than a day or pass between people.
::end

## What Is a Ticketing System?

Think of the paper slip at a shoe repair shop. It has a number, your name, what's wrong with the shoe and the day it'll be ready. The shoe can move from the counter to the workbench to the shelf, and the slip goes with it.

A ticketing system does that for requests. Each one becomes a **ticket**, and everything about it is kept there: the first message, the replies, the photos and the notes your team writes to each other.

What makes it more useful than a folder of emails is that a ticket has a state. An email is read or unread. A ticket is new, being worked on, waiting for somebody or finished, and it can't disappear just because someone opened it.

## What's Inside a Ticket?

Here's #1042 as the service company sees it at 7:15.

| Part | On this ticket | What it's for |
|---|---|---|
| Number | #1042 | Everyone can point to the same thing |
| Requester | Hugo, Bistro Lanterna | Who's waiting for an answer |
| Subject | Dishwasher leaking, lunch at risk | A one-line summary |
| Status | Open | Where the work stands |
| Priority | Urgent | How soon it needs attention |
| Assignee | Tess | The one person responsible |
| Category | Repair, leak | For routing now and reports later |
| Public replies | "Tess can be there at 9:30" | What Hugo reads |
| Private notes | "Same door seal as in March?" | What only the team reads |

The number looks boring, and people love it once they have it. "Any news on 1042?" is a much better question than "any news on that dishwasher thing?"

## How Does a Ticketing System Work?

### 1. A request comes in

Hugo sends an email to service@. He doesn't fill in a form or create an account. The system receives the email, opens a ticket and gives it the next number. Requests from a web form, a chat or a phone call can go into the same list.

### 2. It gets sorted

A rule notices the word "leaking" and sets the priority to urgent. Other rules might send invoices to the bookkeeper or label anything from a certain customer. Deciding what's urgent takes some thought, and our guide on [how to prioritize support tickets](/blog/how-to-prioritize-support-tickets/) gives you a simple way to do it.

### 3. Someone takes it

Tess is on the early shift, so the ticket goes to her. From now on her name is on it. If she goes home sick, somebody can move all of her open tickets to a colleague in a minute.

### 4. The work happens around it

Tess replies to Hugo and leaves a private note asking about the repair in March. A colleague adds that the seal was replaced and the hinge wasn't. She packs a hinge. Without the note, she would've brought another seal and driven back for the right part.

### 5. The status tells the story

At 9:30 she's there. At 10:40 she needs Hugo to run a full cycle and confirm, so the ticket goes to "pending", which means it's the customer's turn. He writes "bone dry, thank you" at 11:20, and she marks it solved.

### 6. It opens again if it has to

If the puddle returns on Sunday, Hugo replies to the same email and #1042 opens again, with everything still attached.

You may wonder how the software knows his reply belongs to #1042. Email has something built in for this. The [standard for email messages](https://www.rfc-editor.org/rfc/rfc5322.txt) gives each one a hidden ID, and a reply should name the ID of the message it answers. Many tools add the ticket number to the subject line as a backup. It also explains why a customer who starts a fresh email often ends up with a second ticket, which you'd then merge into the first.

## What Do Ticket Statuses Mean?

Every product has its own names. These five cover most of them:

| Status | Whose move is it? | Example |
|---|---|---|
| New | Nobody's yet | The email arrived a minute ago |
| Open | Yours | Tess is on it |
| Pending | The customer's | Waiting for Hugo to test the machine |
| On hold | Someone outside | A part is on its way from the maker |
| Solved | Nobody's | Dry floor |

Keep "pending" and "on hold" apart if your tool lets you. A customer who's late to reply needs a nudge. A supplier who's late needs a phone call from you, and your customer needs to hear about it.

## Types of Ticketing Systems

The idea is always the same. What changes is who's asking.

- **Customer support:** people who buy from you ask questions or report problems. You'll see these sold as help desks.
- **IT service desk:** coworkers need a laptop, a password or access to a folder. These tools add things like equipment lists and approval steps.
- **Facilities and field work:** a broken door, a leaking dishwasher. A ticket may need an address and a visit.
- **Shared requests inside a company:** HR questions, design jobs, purchase requests.

If you're reading about the IT kind, you'll meet some special words. Atlassian, which makes Jira, [explains](https://www.atlassian.com/itsm/service-request-management) that a *service request* is someone asking for something to be provided, and an *incident* is an unplanned disruption. "May I have a second monitor?" is the first kind. "The Wi-Fi is down" is the second. A *problem* is the underlying cause of one or more incidents, like the old router behind six Wi-Fi tickets.

Small customer support teams can ignore those terms and lose nothing.

## Ticketing System vs Email Inbox

A normal mailbox can carry you surprisingly far. This is where it stops:

| What you want to know | In a mailbox | In a ticketing system |
|---|---|---|
| Who's handling this? | Ask around | It's on the ticket |
| What's still open? | Scroll and hope | Filter by status |
| What did we promise? | Search the thread | It's all on one page |
| How long did it take? | No idea | It's in a report |
| What do people ask about most? | A feeling | A count by category |

There's a middle step as well. A shared inbox adds owners and statuses to email and keeps the friendlier feel of a conversation. If that sounds closer to what you need, read [shared inbox vs help desk](/blog/shared-inbox-vs-help-desk-which-do-you-need/) before you go shopping.

## Do You Need a Ticketing System?

::checklist Count how many of these happened last month
- A customer wrote "just checking if you saw this"
- Two people worked on the same request without knowing
- Something waited because one person was away
- You couldn't say how many requests were open
- A job took more than two days and passed through more than two people
- Someone asked for a number, and you guessed
::end

With none or one, stay with your mailbox. With two or three, try a shared inbox or a free ticketing plan. At four or more you're already running a ticketing system in people's heads, and moving it into software will be a relief.

Volume matters less than you'd expect. A team that gets 15 requests a week, each lasting ten days, needs tickets more than one that answers 60 quick questions a day.

## What to Look For

You don't need most of the feature list. We'd check these before anything else:

- **Email that behaves.** Replies should come from your own address and land in the right ticket. Test it with a reply from a phone.
- **Private notes.** Make sure they look very different from public replies, because a note sent to a customer by mistake is a bad afternoon.
- **Rules you can read.** If you can't tell what a rule does six months later, you won't dare to change it.
- **A customer portal, if your customers want one.** It's a page where they log in and check their tickets. Business customers often use it. Someone with one question about a refund rarely does.
- **Reply deadlines, if you've promised any.** These are called SLAs, short for service level agreements, and they're often on a higher plan.
- **An easy way out.** You should be able to export your tickets.

### What does a ticketing system cost?

Most companies charge for each agent, meaning each person who answers. On yearly billing, [Zoho Desk](https://www.zoho.com/desk/pricing.html) is free for three people, [Freshdesk](https://www.freshworks.com/freshdesk/pricing/) starts at $19 per agent a month and [Zendesk](https://www.zendesk.com/pricing/) starts at $19 for email tickets. So the three-person company that looks after Hugo's kitchen would pay between nothing and $57 a month to begin with. AI answers and extra channels usually cost more, and our [help desk pricing comparison](/blog/help-desk-software-pricing-compared/) adds those up.

## Mistakes to Avoid in the First Month

**Making customers do the work.** A form with 11 required fields gives you neat tickets and annoyed people. Ask for what you need to begin, then ask the rest in your reply.

**Too many categories.** Nobody can choose between "Repair", "Fix" and "Maintenance" at 7 am. Start with five or six.

**Talking in ticket language.** "Your ticket #1042 has been updated" is a receipt. "Hi Hugo, I'll be there at 9:30 with a new hinge" is help. Keep the number in the subject line and write like a person underneath it.

**Leaving side conversations outside.** If the hinge is discussed in a group chat, the next person won't know about it. Put it in a note.

## Where MagpieReply Fits

MagpieReply is our product, and it sits on the conversation side of this family. Every message from email, website chat, WhatsApp and [other channels](/channels/) becomes a conversation with an owner, a priority, private notes and one of four statuses: open, pending, snoozed or resolved. An AI agent can draft or send the answers to repeated questions.

It doesn't have a portal where customers follow their tickets, and it won't track equipment or plan field visits. Hugo's service company would be better off with a proper service desk. A shop or a small software team that mostly answers questions may find that MagpieReply is all the ticketing it needs.

::magpie Give every message an owner | Statuses, priorities and private notes for all your channels, with AI drafts for the repeats. | /inbox/ | See the inbox

## Conclusion

A ticketing system gives each request a number, a name and a status, and keeps it in sight until it's done. The software matters less than that habit. Hugo's floor got dry because one person owned the puddle and could read what happened in March.

Try it on paper first. Write today's open requests in a list with an owner and a status next to each. If that list already makes you breathe easier, a free plan with a few tickets in it is a good next step. We hope your first one is a small puddle.

## FAQ

### What is a support ticket?
It's the record of one request for help. It has a number, the messages, the person responsible and a status, and it stays open until the request is solved.

### Is a ticketing system the same as a help desk?
Nearly. Ticketing is the part that records and tracks requests. A help desk usually includes ticketing plus extras such as help articles, chat and reports. Many companies use both names for one product.

### Do customers need an account to send a ticket?
Usually not. They email you or fill in a form, and the ticket is created in the background. An account only matters if you offer a portal where they can log in.

### Can I use a spreadsheet as a ticketing system?
For a handful of requests a week, yes. Use columns for date, customer, request, owner and status. You'll outgrow it when people forget to update it or need to reply from inside it.

### What's the difference between a ticket and a conversation?
Mostly tone. Both have an owner and a status. Tools that say "conversation" tend to look like messaging, and tools that say "ticket" tend to have more fields, forms and reports.

## Related Posts

- [Best Ticketing Systems for Small Businesses](/blog/best-ticketing-systems-for-small-businesses/)
- [Shared Inbox vs Help Desk: Which Do You Need?](/blog/shared-inbox-vs-help-desk-which-do-you-need/)
- [How to Prioritize Support Tickets](/blog/how-to-prioritize-support-tickets/)
- [Best Email Ticketing Systems](/blog/best-email-ticketing-systems/)
- [How to Build a Ticket Escalation Process](/blog/how-to-build-a-ticket-escalation-process/)
