---
title: How to Switch From Zendesk to MagpieReply in 7 Steps
desc: Zendesk tickets can't be imported into MagpieReply, but customers and help articles can. Here's a 7-step plan to switch without dropping an open ticket.
keyword: how to switch from zendesk to magpiereply
kind: guide
topic: 95
group: Switch tools
published: 2027-01-16T15:35-05:00
checked: 2026-12-26
---
We'll start with the bad news, because you should hear it before you've planned your weekend around this: MagpieReply can't import your Zendesk tickets.

There's an importer for Intercom and one for Freshdesk. For Zendesk there isn't one today. Your customers can come over, and Magpie can read your help articles. Your old tickets will live in an export file.

For a big support department that's a dealbreaker, and fair enough. For a small team it's often less of a problem than it sounds. Think about the last time someone opened a ticket from 2022. If the answer is "at the audit" or "never", a searchable archive will do.

This guide shows how to move with that in mind.

::answer
To switch from Zendesk to MagpieReply, export your tickets as an archive, import your customers from a CSV, and connect your Zendesk help center so Magpie can read it. Rebuild the macros and triggers you still use, let open tickets finish in Zendesk, and forward your support email to the new inbox.

- **Comes over:** customers (CSV), published help articles for the AI to read
- **By hand:** macros, triggers, tags, groups, your public help center
- **Stays behind:** ticket history, SLA settings, marketplace apps, reports
::end

## Is Switching From Zendesk Worth It for You?

Zendesk is a very good tool for a certain size of problem. If you have skills-based routing, a phone menu, a compliance team and 30 agents, you're the customer it was built for. We'd be a step down.

The teams that do well with a smaller tool look more like this. Say you have 5 people on Suite Team, and Zendesk's AI solves 300 tickets a month:

- Seats: 5 x $55 = $275 a month, billed yearly
- AI: 25 resolutions are included, so 275 x $1.50 = $412.50
- Total: $687.50 a month

MagpieReply Growth is $149 a month with unlimited teammates and 1,000 AI conversations. One warning about that comparison: Zendesk charges for tickets the AI solves, and we count conversations where Magpie sent a reply, solved or not. If Magpie joins 600 conversations to solve 300, you're still inside the plan.

Then there are the things money doesn't cover. Before you go further, check these four against what your team does every day:

| You rely on... | In MagpieReply |
|---|---|
| Apps from Zendesk's marketplace | Slack, webhooks and an API. Few ready-made integrations |
| Phone support | An AI voice agent in early access. No call center |
| Refunds or order changes from the ticket | Not possible. Lookups are read-only, for Stripe and Linear |
| Ticket history for legal or audit reasons | Stays in your export |

If two of those made you nervous, our list of [Zendesk alternatives](/blog/zendesk-alternatives-for-small-businesses/) has tools that go further. If none did, carry on.

## Step 1: Export Everything From Zendesk

You need to do this whether you move to us or anyone else.

An admin can [export support data as JSON, CSV or XML](https://support.zendesk.com/hc/en-us/articles/11005636989850-How-do-I-export-my-data-and-reports-from-all-Zendesk-products). Two details catch people out:

- **The export button isn't there for everyone.** Zendesk says it depends on your plan, and sometimes you have to ask them to switch it on. Check today, not on the day your contract ends.
- **The CSV doesn't have the conversations in it.** It lists tickets, without the descriptions and comments. For the full text you want the JSON file, according to [Zendesk's export guide](https://support.zendesk.com/hc/en-us/articles/4408886165402).

If your plan doesn't have the export, Zendesk's API can get the same data. That's a job for a developer, and not a long one.

JSON isn't fun to read. Ask whoever is technical on your team to turn it into something you can search, even if that's a spreadsheet with one row per ticket. Then open five random tickets in it and compare them with Zendesk. An export nobody has opened isn't a backup yet.

Also download your list of customers as a CSV, and take pictures of your reports.

## Step 2: Import Your Customers

In MagpieReply, go to **Contacts > Import contacts**. There's a sample CSV you can download, and it's worth using, because your columns need to match it: name, email, phone_number, company_name, labels, and so on.

Any extra column becomes a custom attribute. So if you keep "plan" or "country" on your Zendesk users, leave those columns in.

Create your labels first. If a row has a label that doesn't exist in MagpieReply, the whole row is rejected. You'll get an email when the import is finished, and the rejected rows are saved in a file, so you can fix them and try again.

Don't bring everybody. Zendesk creates a user for each person who ever emailed you, including the newsletter robots. Filter by people who wrote in the last two years and your new contact list will be a much nicer place.

## Step 3: Let Magpie Read Your Help Center

This is the easy one. Go to **AI Agent > Train > Content**, choose the Zendesk import and type the address of your help center. There's no password or token, because it reads what's public. It takes your published articles in the main language, up to 500, and checks for changes every day.

So Magpie can start learning on day one, while Zendesk is still running. You don't have to finish the move to see how good its answers are. That's how I'd do it, in fact: test the AI on your own articles first, and only then decide about the rest.

The articles are for Magpie to read. They don't turn into a help center in MagpieReply, and when your Zendesk help center goes offline, that source goes too. Before that happens, copy your articles into MagpieReply's own help center, which can sit on your domain.

How long does that take? Zendesk doesn't have a CSV button for articles, so for a small help center you copy and paste. Forty articles at five minutes each is a bit over three hours. Put on some music. For hundreds, ask a developer to pull them from Zendesk's Help Center API.

## Step 4: Rebuild Your Macros and Triggers

Open your macros in Zendesk and sort them by usage, if you can see it. You'll probably find a few that do most of the work and a long tail that nobody has touched since the person who wrote them left.

Bring the ones that work. Here's how the names match up:

| In Zendesk | In MagpieReply |
|---|---|
| Macro that inserts text | Canned response (type a slash and its name) |
| Macro that does several things | Macro |
| Trigger | Automation rule |
| Tag | Label |
| Group | Team |
| View | Filters and saved folders |
| Suspended or solved ticket | Resolved or snoozed conversation |

An automation rule works like a trigger. Something happens (a conversation starts, or a message comes in), some conditions are checked (inbox, label, words in the message), and then it assigns, labels, replies or sets the priority.

Your old triggers have been added one by one over the years, and some of them exist to fix a problem caused by another one. So don't translate them. Write down what should happen to a new message, on paper, in plain words. For most small teams that fits in five lines, and those five lines are your rules.

## Step 5: Start in Draft Mode

Connect a small channel first, such as a second email address or the chat on one page. Turn on Draft, so Magpie writes and a person sends.

Under every draft you'll see the sources it used. It's also been checked by a second model, and when a claim isn't backed by your articles, the conversation goes to a person with a note about it. Your agents may be used to a bot that closes tickets on its own, so tell them what to look for: is the fact right, and is it something we'd say?

Keep a list of questions it couldn't answer. That's your writing list for the week.

After at least 10 replies sent from drafts, you can run a replay test. Magpie answers those same questions again and gets a score, and a channel needs 90% or more before you can switch it to Auto. Your Zendesk history isn't used for this, so give the draft period the time it needs.

## Step 6: Move Your Email Without Losing Tickets

This is the step to be careful with. Email is probably most of your volume, and there are tickets open right now.

Don't try to move open tickets. Close the door behind them instead:

1. **Choose a date.** A Tuesday or Wednesday morning, not the week of a launch.
2. **New messages go to MagpieReply.** Connect your support address there, by signing in with Google or Microsoft, with your mail server's details, or by forwarding.
3. **Stop sending that address to Zendesk.** Remove the forwarding rule, otherwise both tools get every email and two people answer.
4. **Finish open tickets in Zendesk.** Keep two or three people logged in there. When a customer replies to an old ticket, answer it where it started.
5. **Every few days, chase what's left.** Usually most of it is gone after a week or two. For the last few, start a fresh conversation in MagpieReply with a short summary.

One thing to test before the big day: reply to an old Zendesk ticket from your personal email and see where it lands. It depends on how your addresses were set up, and you want to find that out before a customer does.

::copy Note to your team for the switch day
From tomorrow morning, new emails and chats arrive in MagpieReply. Old tickets stay in Zendesk until they're solved.

If a customer mentions an older problem, look it up in the archive: {link}. Don't ask them to explain it again.

{Name 1} and {Name 2} are watching Zendesk until {date}. If you're not sure where something belongs, ask in {Slack channel} and don't guess.
::end

Your website chat is simpler. Remove Zendesk's widget and add the MagpieReply snippet in the same change, so there's never a page with two of them.

## Step 7: Close Zendesk

Wait until you've had a full week with no replies from customers in Zendesk. Then go through this list before you press anything:

::checklist Before you cancel Zendesk
- The ticket export opens, with comments in it
- Someone other than you knows where it's saved
- All help articles are copied, and the links in your emails and product point to the new ones
- No website page loads the old widget
- Forms on your website send to the new address
- API keys and connected apps are removed
- You know when your contract renews
::end

Old article links will break when the help center closes. If your help center is on your own domain, ask your developer to redirect the ten most visited ones. If it's on a zendesk.com address, you can't count on a redirect once the account is closed, so update the links you control and leave the old one up as long as your contract runs.

## How Long the Switch Takes

For a team of five with 40 articles, a realistic plan looks like this:

| When | What | Time for one person |
|---|---|---|
| Week 1 | Export, customers, connect the help center | Half a day |
| Week 1 | Copy articles, saved replies and rules | 1 to 2 days |
| Weeks 2 and 3 | Draft mode on a small channel | 30 minutes a day |
| Week 3 | Email switch | A morning |
| Weeks 3 to 5 | Finish old tickets in Zendesk | As they come |
| Week 6 | Cancel | An hour |

You'll pay for both for about a month. While MagpieReply is in early access, our side of that is free.

::magpie Compare Zendesk and MagpieReply | Prices, features and the places where Zendesk is still ahead. | /compare/zendesk/ | See the comparison

## Conclusion

Moving off Zendesk goes well when you treat it as two separate jobs. Old tickets get finished and archived where they are. New ones start in a clean inbox with your customers, your articles and five sensible rules.

You can try the risky part first, for free. Connect your public help center, ask Magpie the ten questions you get most, and read the answers. If they're bad, you've lost twenty minutes and you still have Zendesk.

## FAQ

### Can I import Zendesk tickets into MagpieReply?
Not at the moment. You can export them from Zendesk and keep them as an archive. Customers come over by CSV, and a developer can use our API if you need something special.

### Will I lose my Zendesk help center?
The Zendesk version goes offline when you close the account. Copy your articles into MagpieReply's help center before then. Connecting them to Magpie isn't the same thing as moving them.

### Can I use Magpie inside Zendesk?
No, it only works in MagpieReply's inbox. If you'd like to keep Zendesk and change its AI, see [Zendesk AI agents alternatives](/blog/zendesk-ai-agents-alternatives/).

### What happens to customers with open tickets?
Nothing they'd notice. Their ticket is finished in Zendesk by the same people. The next time they write, it arrives in MagpieReply.

### Does the switch cause downtime?
It shouldn't. Email keeps arriving at your mail provider the whole time, so the worst case is that messages wait there for a few minutes while you change the connection.

## Related Posts

- [Zendesk Alternatives for Small Businesses](/blog/zendesk-alternatives-for-small-businesses/)
- [Zendesk AI Agents Alternatives](/blog/zendesk-ai-agents-alternatives/)
- [How to Set Up a Shared Inbox](/blog/how-to-set-up-a-shared-inbox/)
- [How to Create a Help Center](/blog/how-to-create-a-help-center/)
- [How to Set Up an AI Agent for Customer Service](/blog/how-to-set-up-an-ai-agent-for-customer-service/)
