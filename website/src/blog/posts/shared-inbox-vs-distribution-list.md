---
title: Shared Inbox vs Distribution List
desc: A distribution list sends copies of an email to several people. A shared inbox keeps one copy everyone works on. See which fits, and how to switch safely.
keyword: shared inbox vs distribution list
kind: guide
topic: 275
group: Help desk and shared inbox
published: 2027-04-14T09:10-04:00
checked: 2026-12-31
---
An email arrives at hello@ asking if there's room for a nervous beagle in the Saturday class.

At this puppy training school, which we've made up, hello@ is a distribution list with five trainers on it. So the beagle email lands in five separate inboxes. Mia reads it on the bus and thinks Omar will answer, because he runs Saturdays. Omar sees that all five of them got it and figures it's handled. On Friday the owner writes again, a little less friendly.

Swap the list for a shared inbox and there's a single beagle email. Mia puts Omar's name on it, and the other three never have to think about it.

That's the main difference, and it decides nearly everything else. Below you'll see what each one does well, and how to move from one to the other in Microsoft 365 or Google, including the moment when mail could go missing.

::answer
A distribution list is an address that forwards a copy of each email to every member. A shared inbox is one place where a team reads, assigns and answers the same email together.

- **Use a distribution list** to tell a group something: news, schedules, alerts.
- **Use a shared inbox** when an email needs an answer from one person on the team.
- If customers write to the address, you almost always want the shared inbox.
::end

## What Is a Distribution List?

A distribution list is an email address with a list of people behind it. Write to trainers@ and everyone on the list gets their own copy in their own mailbox. You may also see it called a distribution group, a mailing list or a group alias.

The list doesn't store anything you can work from. It's more like a photocopier by the front door: mail comes in, copies go out, and what happens to each copy is up to the person holding it.

Microsoft describes distribution groups as [best for broadcasting](https://learn.microsoft.com/en-us/microsoft-365/admin/create-groups/compare-groups) information to a set group of people. For support addresses and front desks, the same page points to shared mailboxes.

## What Is a Shared Inbox?

A shared inbox is a single mailbox or list of conversations that several people open from their own accounts. There's one copy of each email. When somebody answers, everybody can see the answer.

You'll find it in two strengths:

- **A shared mailbox** from your email provider. Everyone sees the same folder, and replies come from the shared address.
- **Shared inbox software**, which adds an owner and a status for each conversation, plus private notes and rules.

If the term is new to you, our explainer on [what a shared inbox is](/blog/what-is-a-shared-inbox/) walks you through a morning with one.

## Shared Inbox vs Distribution List: Side by Side

| | Distribution list | Shared inbox |
|---|---|---|
| Copies of each email | One per member | One in total |
| Can you see if it was answered? | Only if the person copies the list | Yes |
| Whose job is it? | Nobody can tell | The assigned person, in software |
| Replies come from | Your own address, unless an admin allows more | The shared address |
| A new colleague sees | Mail from today onward | The history as well |
| Someone deletes an email | Only their copy goes | It's gone for the whole team, in many setups |
| Reports | None | Often, in software |
| Cost | Comes with business email | Free with your provider, or paid software |
| Best for | Announcements | Questions that need an answer |

Three things in here deserve a closer look.

**Replies.** When Mia answers the beagle email from her own mailbox, the customer sees mia@ and will write to Mia next time, even in the week she's on holiday. In Microsoft 365 an admin can give people [permission to send as the group](https://learn.microsoft.com/en-us/exchange/recipients-in-exchange-online/manage-distribution-groups/manage-distribution-groups), so replies come from hello@. That fixes the address, but her colleagues still won't see what she wrote.

**Outside mail.** In Microsoft 365, a new list [turns away emails from outside your company](https://learn.microsoft.com/en-us/exchange/recipients-in-exchange-online/manage-distribution-groups/manage-distribution-groups) until an admin allows them. That tells you what lists were made for.

**New colleagues.** A trainer who joins in May gets every email from May. The long discussion in April about the beagle's allergy is in four other people's mailboxes.

## What Does a Distribution List Cost You?

A list is free, and it can still take a bite out of the week. Let's count for the puppy school.

About 38 customer emails arrive at hello@ on a working day. Each goes to five people, and one of them answers.

| What happens | The sum | Result |
|---|---|---|
| Copies delivered | 38 × 5 | 190 a day |
| Copies opened by someone who won't answer | 38 × 4 | 152 a day |
| Time to open, read and decide, at 30 seconds | 152 × 30 s | About 1 hour 16 minutes a day |
| Over 21 working days | 21 × 76 min | About 26.6 hours a month |

The 30 seconds is our guess, and people do get quicker at ignoring things. That's its own risk, of course: the faster you skim, the easier it is to skip the one that was yours.

## When Is a Distribution List the Better Choice?

Often, and it would be a shame to replace a list that works. Keep it when:

- **You're telling people something.** "The hall is closed on Monday" needs readers, and no one has to act on it.
- **Everyone should have their own copy.** Security alerts are a good example. If one person deletes theirs, the rest still have it.
- **The group is large.** All 80 volunteers at a dog show can be on a list. You wouldn't want 80 people in one inbox.
- **The members are outside your company.** Lists can include outside contacts. Microsoft's shared mailboxes can't.
- **Mail is rare.** If an address gets two emails a month, add two people and move on.

A quick test: read the last ten emails sent to the address. If most of them ask for something, you need an inbox. If most tell you something, the list is doing its job.

## The Options in Between

You don't have to jump straight from a list to paid software. Your email provider probably has something already.

| Option | How it works | Worth knowing |
|---|---|---|
| Microsoft 365 shared mailbox | One mailbox that appears in each person's Outlook | Up to 25 people, 50 GB without a license, and no owners for each email |
| Microsoft 365 Group | Shared inbox and calendar, with optional copies to members | Works for larger groups and can include guests |
| Google Groups Collaborative Inbox | Members take, assign and complete conversations | You work on the Groups website, away from Gmail |
| Shared inbox software | Owners, statuses, notes and rules | Another tool to pay for and learn |

The limits in the first row come from [Microsoft's page on shared mailboxes](https://learn.microsoft.com/en-us/microsoft-365/admin/email/about-shared-mailboxes). It also mentions that you can't stop members from deleting messages, so think about who gets access.

For a group of two or three who sit together, the provider's version is often enough. Once you're asking "did anyone answer this?" more than once a week, look at software. We've compared options for [Outlook](/blog/best-shared-inbox-tools-for-outlook/) and for [Gmail](/blog/best-shared-inbox-tools-for-gmail/).

## How to Switch in Microsoft 365

You'll need someone with an Exchange admin role. There's one catch that surprises people: the list and the new mailbox can't use the same address at the same moment. Microsoft's guide on [converting a distribution list](https://learn.microsoft.com/en-us/exchange/recipients-in-exchange-online/manage-distribution-groups/convert-distribution-groups-to-shared-mailboxes) says there's no automated method either, so you'll do it by hand.

1. **Write down what the list does today.** Note its members and owners, and check whether it belongs to any other list. You'll add the mailbox back to those later.
2. **Give the list a different address,** such as hello-old@. That frees up hello@. Check that the old address is really gone from the list, including as a second address (an alias).
3. **Create the shared mailbox.** In the Exchange admin center, go to Recipients, then Mailboxes, then Add a shared mailbox. Use the freed address.
4. **Add your people** and give them both Full Access and Send As. The first lets them open the mailbox, and the second lets them reply from hello@. Microsoft says you need both for it to work properly.
5. **Restart Outlook.** The mailbox normally [appears by itself](https://learn.microsoft.com/en-us/microsoft-365/admin/email/create-a-shared-mailbox) after that.
6. **Test from a personal address,** then retire the old list.

Emails sent between steps 2 and 3 could bounce, because for a moment nobody owns hello@. Pick a slow hour, such as early on Sunday, and have the new mailbox's details ready.

If you'd like to keep the "copy for everybody" habit and gain a shared history, an admin can offer the list's owner an [upgrade to a Microsoft 365 Group](https://learn.microsoft.com/en-us/exchange/recipients-in-exchange-online/manage-distribution-groups/upgrade-distribution-lists) instead. The address stays the same. It only works for plain lists managed in the cloud, without other lists nested inside.

## How to Switch in Google Workspace

If hello@ is already a Google Group, this is easier, because the address can stay where it is.

1. Sign in to [Google Groups](https://groups.google.com) as an owner or manager of the group, and open its settings.
2. Under the additional Google Groups features, choose the option that [makes it a Collaborative Inbox](https://support.google.com/groups/answer/2464926).
3. Check the permissions. To assign conversations, members need the one called ["Who can moderate metadata"](https://support.google.com/groups/answer/2464975). If they should reply from hello@, turn on "Who can post as group" for them too.
4. Show the team how to [take, assign and complete](https://support.google.com/a/users/answer/167430) a conversation.

If you don't see Groups at all, your administrator has to turn on Groups for Business first.

Members may still get copies in Gmail, depending on their subscription setting. That's handy in week one. After that, ask people to work from the shared list, or you'll have both problems at once.

## Tell Your Team What Changes

The tool takes an hour. The habit takes about two weeks, and one clear message shortens that.

::copy Message to the team
Hi everyone,

From Monday, emails to {{address}} won't come to your own inbox anymore. They'll all be in one shared place: {{link}}.

How it works:
- Before you answer, put your name on the email.
- If it's for someone else, assign it to them. Please don't forward it.
- If your name's on it, the customer is waiting for you.

News and schedules still come through {{list address}}, so nothing changes there.

If anything's confusing, tell me. We'll fix it on Friday.
::end

The line about news matters. Many teams need both: a list for telling each other things and an inbox for answering customers. Giving them separate addresses keeps them out of each other's way.

## Moving to MagpieReply

If you want owners and statuses without changing your address, that's what our own product does. You [connect your support email](/channels/email/) by signing in with Google or Microsoft, using your mail server's details, or forwarding the address. Every email gets one owner, and rules can send "invoice" to one person and "class times" to another. Website chat and WhatsApp can join the same list later.

It's $49 a month for the whole team on the Starter plan, however many trainers you have. For five people who get ten emails a day, a free shared mailbox makes more sense, and we'd begin there.

::magpie One email, one owner | Connect the address customers already use and see who's answering what. | /channels/email/ | See how email works

## Conclusion

A distribution list hands out copies, which is perfect for news and unreliable for questions. A shared inbox keeps one copy that a team can work on together. Look at what arrives at the address, and the choice makes itself.

This week, search your own mailbox for the busiest list you're on and count how many of the last ten emails needed an answer. If it's more than half, start with step 1 above. The beagle and his owner will thank you.

## FAQ

### Is a shared mailbox the same as a distribution list?
No. A shared mailbox stores one copy of each email that several people can open. A distribution list stores nothing for the team and sends a copy to each member's own mailbox.

### Can I have a distribution list and a shared mailbox with the same address?
No, an address can only belong to one of them at a time. You can use two addresses, though, such as hello@ for customers and team@ for news.

### Do people on a distribution list see each other's replies?
Only when the person replying includes the list. A normal reply goes to the sender alone, so the rest of the group can't tell that it was answered.

### Can I turn a distribution list into a shared mailbox?
Yes, with a few manual steps. In Microsoft 365 you free up the address, create a shared mailbox with it and add the same people. Old emails stay in each member's own mailbox.

### Is a Google Group a distribution list or a shared inbox?
It can be either. By default it works much like a mailing list. With the Collaborative Inbox setting on, members can assign conversations and mark them complete.

## Related Posts

- [What Is a Shared Inbox?](/blog/what-is-a-shared-inbox/)
- [How to Set Up a Shared Inbox](/blog/how-to-set-up-a-shared-inbox/)
- [Best Shared Inbox Tools for Outlook](/blog/best-shared-inbox-tools-for-outlook/)
- [Best Shared Inbox Tools for Gmail](/blog/best-shared-inbox-tools-for-gmail/)
- [How to Manage a Shared Support Inbox](/blog/how-to-manage-a-shared-support-inbox/)
