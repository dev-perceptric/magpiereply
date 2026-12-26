---
title: How to Use AI to Answer Customer Emails
desc: Three ways to use AI to answer customer emails, a prompt you can copy, a worked example with a three-question email, and which emails to keep for people.
keyword: how to use ai to answer customer emails
kind: guide
topic: 51
group: Set up an AI agent
published: 2026-12-28T15:35-05:00
checked: 2026-12-26
---
Email is harder for AI than chat, and most guides skip over why.

A chat message is short. "Do you ship to Canada?" An email comes with a story, two questions, a photo, a signature with five phone numbers, and the whole thread from last March underneath. The customer also expects a complete reply. In chat you can go back and forth. By email, a half answer costs them another day.

AI can still take a lot of email off your plate. You just need to set it up for email, and not treat it like a slow chatbot.

::answer
To use AI to answer customer emails, connect your support address to a tool that drafts replies from your own help content, and have a person check each draft before it's sent. Once a type of email comes back right every time, let AI send those by itself. Keep complaints, refunds and unusual requests with your team.

- For a few emails a day, a general AI assistant and a good prompt will do.
- For a shared inbox, use a tool that reads your content and the thread.
- Check that the reply covers every question in the email.
::end

## Three Ways to Answer Customer Emails With AI

| Way | Good for | What to watch |
|---|---|---|
| Paste the email into an AI assistant | Under 10 emails a day, one person | It doesn't know your policies, and you're pasting customer data |
| AI drafts inside your shared inbox | Teams, repeat questions | Someone still has to read and send |
| AI sends replies itself | Simple questions, nights and weekends | You need good content, checks and an exit |

Most teams should aim for the second and grow into the third. Let's go through each one.

### 1. An AI assistant and a prompt

If you answer eight emails a day, you don't need new software. Open ChatGPT, Claude or whatever you already pay for, and use a prompt that includes the facts. Without them, it'll write a beautiful email with a made-up return policy.

::copy Prompt for answering a customer email
You write email replies for [company], which sells [what]. Use only the facts below. If the email asks something the facts don't cover, write [CHECK: what's missing] in that spot and don't guess.

Facts:
[paste the policies, prices and times that matter for this email]

How to write:
- List every question in the email first, then answer each one, in order.
- Start with the answer to the most important question.
- Plain, friendly words. No longer than it needs to be.
- If something went wrong, say sorry once.
- Finish with what happens next, and when.
- Sign off as [name].

The email:
[paste, with names, addresses, phone and card numbers removed]
::end

The `[CHECK: ...]` part is what makes this safe to use at speed. You scan for brackets and fill them in.

Remove personal details before pasting, and look at your assistant's data settings. Customers didn't sign up for their address to end up in someone else's chat history. We cover this in [how to protect customer data](/blog/how-to-protect-customer-data-when-using-ai-support/).

### 2. AI drafts in your shared inbox

Once two people answer email, or you catch yourself pasting the same policy all week, move the AI to where the email already is.

A drafting tool reads the new email, searches your help center and website, and leaves a reply waiting in the thread. You read it, fix it, send it. Help Scout has AI Drafts from its Plus plan, Front has AI drafting built in, and MagpieReply does it in Draft mode.

The gain is bigger than typing speed. The slow bit of email is rarely the typing. It's switching tabs to look up whether the warranty is 12 months or 24.

### 3. AI that sends on its own

This is the version where a customer writes at 11 PM and gets a correct answer at 11:01. It works well for emails with a clear question and a published answer. It works badly for everything else, so the trick is to let it send only certain types, and to have a check in between.

## Decide Which Emails AI Should Answer

Sort your last 50 emails into three piles. For a shop that sells espresso machines and spare parts, that could be:

| Email | Who handles it |
|---|---|
| "Which gasket fits the 2019 model?" | AI sends, if the parts page is good |
| "How do I descale it?" | AI sends |
| "Do you deliver to Portugal, and how much is it?" | AI sends |
| "My machine leaks, video attached" | AI drafts, a person checks |
| "Can I change my delivery address?" | AI collects the order number, a person does it |
| "This is the second broken machine. I want my money back." | A person, from the first line |
| Suppliers, invoices, job applications, sales pitches | A person, or a rule that files them away |

That last row matters more for email than for any other channel. Nobody sends job applications through your chat widget. A support address gets everything, and you don't want AI writing a cheerful reply to your landlord. Filter that out with ordinary inbox rules before AI sees it.

## A Worked Example: One Email, Three Questions

Here's a typical one for the espresso shop:

> Hi, I bought the Aria 2 from you in October and want to start descaling it. Can I use citric acid, or do I need your liquid? Also if I order the liquid today will it be here by Friday? And can you send it to my office this time, not home. Thanks, Ruben

A lazy AI answers the first question and stops. Count what's in there: a product question, a delivery question and an address change.

A good draft looks like this:

> Hi Ruben,
>
> Please don't use citric acid in the Aria 2. It can damage the aluminum boiler. Our descaling liquid is made for it, and one bottle does four rounds.
>
> Standard delivery takes 2 to 4 working days, so Friday is possible but I can't promise it. Express arrives the next working day if you order before 2 PM.
>
> For your office, enter the new address at checkout. It won't change the home address on your account.
>
> Best,
> Nina

Every fact there needs a source: the boiler warning from the manual, the delivery times from the shipping page, the address step from a help article. If the shop never wrote down the citric acid warning, the AI should leave that part for a person. A wrong answer there breaks a machine.

And notice what it does with "by Friday". It gives the range and the safer option. AI tends to say yes to please people, so check delivery promises closely in the first weeks.

## Set Up AI for Your Support Email

1. **Use a shared address.** support@ or hello@, never someone's personal inbox. AI reading Nina's email will read all of Nina's email.
2. **Connect it.** Most tools sign in to Google or Microsoft, use IMAP and SMTP for other providers, or take forwarded mail. Send one test from outside and check that the reply comes from your address, in the same thread.
3. **Add the content.** Help articles, shipping and return pages, manuals.
4. **Write a few email rules.** Answer every question. Keep the greeting and sign-off your team uses. Ask for everything missing in one go, because each extra round takes a day.
5. **Filter the rest.** Newsletters, receipts, out-of-office replies and no-reply addresses shouldn't reach the AI.
6. **Run drafts for two weeks.** Keep count of sent as is, edited and thrown away.
7. **Switch on sending** for the types that were nearly always sent as is.

::note Watch for loops
Two automatic systems can email each other all night: your AI answers their out-of-office, which answers your AI. Ask your tool how it handles automatic replies, and set a limit of two or three AI replies per thread before a person has to look.
::end

## What AI Gets Wrong in Email

Read drafts with this list next to you for the first week:

- **It misses the question in the last line.** People often hide the real one there, after "oh, and".
- **It answers the old thread.** The customer replied to a message from March, and AI picks up the March problem.
- **It can't use the attachment.** Some tools read images, some don't. If a photo carries the whole message, the draft may be nonsense.
- **It's too long.** Three warm paragraphs before the answer. Tell it to put the answer first.
- **It promises.** "We'll make sure this never happens again." Will you?

If you want a standard to compare with, here's [how to write a customer service email](/blog/how-to-write-a-customer-service-email/).

## What It Costs

Check how the tool counts email, because it's often different from chat. At My AskAI, the first reply to an email uses twice the credits of a chat reply. Freshdesk counts an email session as a 72-hour window from the customer's first message, so a slow thread can use two. Help Scout charges $0.75 for each email or chat its AI resolves, once per conversation.

For a full comparison, see [how to calculate the cost of an AI support agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/).

## Answer Customer Emails With Magpie

In MagpieReply, our own product, you add your support address under Channels. Connect the mailbox or forward mail to it, and replies come from your own address. Magpie then reads each new email, searches your help center, website and files for each part of the question, and leaves a draft with its sources next to it.

Before you see the draft, a second model checks every claim against those sources. In our example, "one bottle does four rounds" would be flagged if no page said so. Email stays in Draft until you choose otherwise, and Auto unlocks only after your team has sent at least 10 replies from its drafts and Magpie scores 90% or better answering those questions again.

What it won't do is open the order and change Ruben's address, or tell him where a parcel is. Those go to your team. Magpie is in early access, too, so I'd run it next to your normal routine for a while before relying on it.

::magpie Let Magpie write the first draft | Connect your support address, and every reply waits for you with its sources. | /channels/email/ | See AI email replies

## Conclusion

AI is good at the part of email you don't enjoy: finding the policy, writing it up again, saying it politely for the ninth time today. It's not good at deciding whether Ruben deserves a free bottle for his trouble.

Begin with drafts. After two weeks you'll know which emails you're only pressing send on, and those are the ones to hand over.

## FAQ

### Can AI reply to customer emails automatically?
Yes. Several tools can send replies without a person. Use it for common questions with a published answer, set a limit on replies per thread, and make sure anything unclear goes to your team.

### Is it safe to paste customer emails into ChatGPT?
Remove names, addresses, phone numbers and payment details first, and check what your plan does with the data. For regular use, a support tool with proper data terms is the better choice.

### Will customers know an email was written by AI?
Often not, if a person checked it. If AI sends without a check, tell them. A line in the signature such as "This reply was written by our AI assistant. Reply 'person' to reach the team" is honest and gives them a way out.

### Can AI answer emails in other languages?
Yes, most tools can read a question in one language and answer from content in another. Have someone who speaks the language check a few before you let it send alone, especially on policies.

### What's the best AI for answering customer emails?
It depends on where your email lives now and how many people answer it. We compared the options in [best AI email reply software for support teams](/blog/best-ai-email-reply-software-for-support-teams/).

## Related Posts

- [Best AI Email Reply Software for Support Teams](/blog/best-ai-email-reply-software-for-support-teams/)
- [Best AI Agents for Email Support](/blog/best-ai-agents-for-email-support/)
- [How to Write a Customer Service Email](/blog/how-to-write-a-customer-service-email/)
- [How to Set Up a Shared Inbox](/blog/how-to-set-up-a-shared-inbox/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
