---
title: How to Switch From Tidio to MagpieReply
desc: How to switch from Tidio to MagpieReply in one weekend: save your contacts and best chats, set up the AI, swap the widget cleanly and cancel in the right order.
keyword: how to switch from tidio
kind: guide
topic: 294
group: Switch tools
published: 2027-04-23T14:10-04:00
checked: 2026-12-31
---
Moving off Tidio is mostly a weekend job. You take one small piece of code off your website, put another one on, and bring a spreadsheet of contacts along.

There's one thing to know before you start. Tidio lets you download chat transcripts one at a time, and there's no button for all of them. MagpieReply, the tool we make, has no Tidio importer either. So your old chats mostly stay behind, and the real question is which 20 or 30 are worth saving.

For a shop or a small service business, that's usually fine. Nobody rereads "are you open on Sunday?" from last March. Below is a plan by the hour, with the messages, lists and checks you'll want along the way.

::answer
To switch from Tidio to MagpieReply, export your contacts as a CSV, save the few transcripts that matter, and copy your Lyro answers and macros into a document. Set up MagpieReply and test it, then swap the chat widget on your website. Cancel the Tidio plan before you uninstall it.

- **Time:** about seven hours over a weekend, plus a week or two of checking drafts
- **Comes over:** contacts, and any answers you paste in
- **Doesn't come over:** chat history, Flows and Shopify order actions
::end

## Is It Worth Switching From Tidio?

It depends on what bothers you today. Here's how we'd answer a friend.

| What you say | Our honest answer |
|---|---|
| "I'm on the free plan and it's enough" | Stay. We don't have a free plan, and ours starts at $49 a month |
| "I use Flows to pop up offers and sell" | Stay. Tidio's Flows are made for that |
| "My team changes Shopify orders from the chat" | Stay. We aren't connected to Shopify |
| "The AI and my team share one limit, and we keep hitting it" | Have a look. Your team's replies are free with us |
| "I'd like email, WhatsApp and phone calls in one place with the AI" | Have a look |
| "The AI sometimes says things that aren't on my site" | Have a look. Each chat and email reply is checked against your sources first |

### A small price example

Harbor Paws is a made-up dog grooming salon with three people. It has 500 conversations a month: the AI handles 280, and people answer the other 220.

| | Tidio with the Lyro AI, monthly | MagpieReply Starter |
|---|---|---|
| Counted | 500 conversations | 280 AI conversations |
| Price | $350 | $49, with 300 AI conversations included |

That's a flattering example for us, because 280 fits just under 300. With 400 AI conversations, Harbor Paws would buy one $20 pack and pay $69. And at the small end it's a different story: Tidio with 50 conversations costs $39, and it's free without the AI.

These come from [Tidio's pricing page](https://www.tidio.com/pricing/) at the end of December 2026. If you subscribed before November 16, 2026, Tidio says your old plan and limits stay as they are, so look at your own bill. Our [Tidio pricing guide](/blog/tidio-pricing/) explains the plans.

## Friday Evening: Save What You Need (2 Hours)

### Your contacts

In Tidio, open the contacts list, select the people you want and [export them as a CSV](https://help.tidio.com/articles/contacts-list/). It works on every plan.

Watch out for one small trap. The file only has the columns you can see on the screen at that moment. So before you export, switch on every column you care about, such as phone number and tags. Open the file afterward and check it.

### The chats worth keeping

Tidio's help page on [chat transcripts](https://help.tidio.com/articles/chat-transcripts/) shows how to download one conversation at a time. You don't need all of them. Save these:

- complaints and refunds from the last year
- any agreement on a special price or date
- chats with regular customers that explain their history
- 15 good answers that show how your team sounds

The last group isn't for the archive. You'll use it on Saturday to teach the AI your tone.

If you must keep every conversation, for legal reasons for example, ask Tidio's support what they can offer before you cancel. A developer could also look at Tidio's API.

### Your answers

Go through these four places and copy the useful text into a single document:

::copy What to copy out of Tidio
1. Lyro AI Agent > Knowledge > Data sources
   Every question and answer you typed by hand
2. Settings > Macros
   The replies you used this month
3. Flows
   For each one: what starts it, what it says, what it asks
4. Chat settings
   Welcome message, offline message, opening hours, colors
::end

Website pages in Lyro don't need copying. You'll give MagpieReply the same address.

## Saturday Morning: Set Up MagpieReply (3 Hours)

Start the trial. It lasts 14 days, includes 300 AI conversations and doesn't ask for a card.

**Hour one: the knowledge.** Add your website, and Magpie, our AI agent, reads up to 50 pages of it. Put the hand-typed Lyro answers into a few help articles, grouped by subject. For Harbor Paws that's "Prices by dog size", "Before your visit" and "Changing an appointment".

**Hour two: the rules.** Tell Magpie what kind of business you are, how you sound, and what to leave to people. Paste in two or three of those good answers as examples. Then rebuild your macros as canned responses, and invite the team.

What about Flows? Try to turn each one into something else:

| Your Tidio Flow | In MagpieReply |
|---|---|
| Says hello and offers three buttons | A welcome message, and the AI understands free text |
| Asks for name, email and dog breed | A procedure: steps the AI follows in order |
| Answers when you're closed | Business hours, with the AI on |
| Shows a discount when someone leaves the page | No match, so use a tool on your website |

**Hour three: the contacts.** Open the CSV from Tidio, rename the columns to match, and import it.

::copy Contact columns to rename
In your Tidio file      In MagpieReply
Name                    name
Email                   email
Phone                   phone_number
Tags                    labels
Company                 company_name
::end

Column names in your file may look a little different. Create the labels before the import, or rows that use a missing label are refused. And import ten people first. If those look right, do the rest.

## Saturday Afternoon: Try to Break It (1 Hour)

Your customers won't see anything yet, so this is the fun part. Ask Magpie the questions people really send you, typos and all. Harbor Paws tried these:

- "how much for a poodle"
- "my dog bites is that ok"
- "can i come at 7 on sunday"
- "cancel tmrw pls"
- "do you do cats??"

For each answer, ask yourself two things. Is it true? Would we have said it that way? When an answer is off, the fix nearly always belongs in an article, so change that and ask again.

"My dog bites" is one the salon wants to answer personally. So it goes on the list of things Magpie hands over.

## Sunday: Swap the Widget (1 Hour)

Choose a quiet hour. How you do this depends on your website.

**On Shopify:** go to Online Store > Themes > Edit theme > App embeds, switch off the Tidio widget and save. Leave the Tidio app itself installed for now.

**On WordPress:** deactivate the Tidio plugin. You can delete it later.

**On any other site:** find the line with `code.tidio.co` in it, just before the closing `</body>` tag, and take it out.

Those steps come from [Tidio's own uninstall guide](https://help.tidio.com/articles/uninstall-tidio/). Next, add the MagpieReply widget. Our guide to [adding a chatbot to your website](/blog/how-to-add-an-ai-chatbot-to-your-website/) has the steps for each platform.

Then check from your phone, in a private window:

::checklist After the swap
- One chat bubble shows, in the right corner
- It doesn't cover the cart button or the cookie notice
- A test message arrives in your new inbox
- Your reply shows up in the chat
- It works on the home page, a product page and the contact page
- The colors look like yours
::end

If you see two bubbles, some old code is still there. Tidio says that removing the app can leave code in a theme, so search your theme files for "tidio".

If you use Tidio for Messenger, Instagram or WhatsApp as well, connect those after the website has run well for a few days. One change at a time makes it much easier to see what went wrong.

## The First Two Weeks: Let It Draft

Turn on Draft mode for your new inbox. Magpie writes, you read, fix and send. Your first Monday might feel slower than normal, and by Thursday it usually doesn't.

Then, when you're comfortable, there's a test: at least ten past replies that your team sent from Magpie's drafts, and nine out of ten have to pass. After that you can let it answer chats alone. In Auto mode it hands over to a person after two answers in a conversation, and refunds always wait for you.

People who know you may ask about the new chat. Here's something friendly to send:

::copy Short reply for customers who notice
Hi {name}! Yes, we have a new chat. You can still ask us anything, and there are real people here every day from {hours}. We can't see chats from the old one, so if we were in the middle of something, tell me and I'll pick it up.
::end

## Last Step: Cancel Tidio in the Right Order

Tidio's guide asks you to cancel all paid plans before you remove the app, so do it in that order. Otherwise you could take the chat off your site and still be paying for it.

1. **Check your dates.** [Tidio's terms](https://www.tidio.com/terms/) say it doesn't have to refund unused time, and you keep access until the end of the period you've paid for. So there's no rush on day one of a new month.
2. **Cancel the plan** under [Settings > Project > Billing > Subscription](https://help.tidio.com/articles/manage-your-subscription/). On Plus or Premium, contact their support.
3. **Look for extras,** such as Flows or a help center, if you pay for them separately.
4. **Take a last look** at the transcripts and contacts you saved.
5. **Uninstall** the app or plugin.

Keep the contacts file somewhere safe and private, and delete it once you've checked the import. It's your customers' personal data, and a copy in a Downloads folder helps nobody.

::magpie Meet your new chat widget | See how it looks on a page, and what your team sees on the other side. | /channels/website-chat/ | See website chat

## Conclusion

A switch from Tidio is small enough for one weekend: Friday for saving, Saturday for setting up, Sunday for the swap. Your chat history is what you give up, so choose the conversations you'd miss and save those first.

If you're still unsure, do only Saturday. Set up the trial, put it on a hidden test page, and ask it the five strangest questions your customers have ever sent. You'll know by lunchtime whether it's for you, and Tidio will still be running as if nothing happened.

## FAQ

### Can I move my Tidio chat history to MagpieReply?
No. Tidio downloads transcripts one by one, and MagpieReply has no importer for them. Save the ones you need as files. New conversations start fresh, with the customer's contact details in place if you imported them.

### Will my website be without chat during the switch?
Only for the few minutes between removing one widget and adding the other. Do it at a quiet hour and most visitors won't notice.

### Does MagpieReply have a free plan?
No. There's a 14-day trial without a card, and then plans start at $49 a month. If you need free chat, Tidio's free plan or one of the [other free tools](/blog/best-free-live-chat-software/) is a better fit.

### Can I keep Tidio's Flows?
Not in MagpieReply. Flows that ask questions can become procedures for the AI, and simple ones can become automation rules. Pop-up offers have no match.

### What happens to Lyro's knowledge when I leave?
It stays in Tidio. The pages it learned from are yours, so MagpieReply can read the same website. Copy the answers you typed by hand before the subscription ends.

## Related Posts

- [Tidio Alternatives for Small Businesses](/blog/tidio-alternatives-for-small-businesses/)
- [Tidio Pricing](/blog/tidio-pricing/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
