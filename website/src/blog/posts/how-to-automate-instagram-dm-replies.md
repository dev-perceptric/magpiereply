---
title: How to Automate Instagram DM Replies (and Keep It Human)
desc: Automate Instagram DM replies within Meta's rules. Learn the 24-hour window, what to automate, how comment replies work, and see 4 messages you can copy.
keyword: how to automate instagram dm replies
kind: guide
topic: 75
group: WhatsApp, Instagram and other channels
published: 2027-01-08T11:20-05:00
checked: 2026-12-26
---
You post a photo of a new jacket. By lunch there are 40 DMs, and 31 of them say "price?"

You know the answer. You've typed it 31 times. Meanwhile, message 32 is from somebody whose order never arrived, and she's been waiting since yesterday, buried under all those prices.

That's the real reason to automate Instagram DMs. The easy ones hide the ones that need you. Here's how to set it up inside Meta's rules, and which messages to leave alone.

::answer
To automate Instagram DM replies, switch to a professional account, connect it to a tool that uses Meta's messaging API, and set up answers for your most repeated questions. You can use fixed replies for simple things or an AI agent that answers from your content. Automated replies must go out within 24 hours of the person's message.

- You need a Business or Creator account.
- After 24 hours, only a person can reply, for up to 7 days.
- Tell people when they're talking to a bot.
::end

## Check Your Account First

Automation only works on Instagram professional accounts, which means Business or Creator. If yours is personal, you can switch in Instagram's settings, and it's free.

While you're in there, fix two things that Meta explains in its [messaging docs](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/overview) and almost nobody knows:

- **Turn on notifications for the inbox.** They're off by default.
- **Open the Requests folder.** Messages from people who don't follow you land there. Those are often new customers. Go through it before you connect anything, because requests that have been quiet for 30 days may not show up in a connected tool.

And one surprise for later: when you answer one of those requests from a connected tool, the conversation moves to the **General** folder in the Instagram app. It isn't lost. Tell whoever still looks in Primary.

## Know Meta's Rules for Automated DMs

You don't need to read the whole policy. These are the parts that affect you:

| Situation | What's allowed |
|---|---|
| Someone messages you | Reply within 24 hours, by bot or by hand. Each new message restarts the clock |
| It's been more than 24 hours | A person can reply by hand for up to 7 days, if your tool supports it. Bots can't |
| They came from an ad that opens a DM | The window can last up to 7 days from their first message |
| Someone comments on your post | One private message within 7 days. You can only write again once they answer |
| You want to message people who never wrote or commented | Not allowed |

This comes from [Meta's messaging policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy) and its page on [private replies](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/private-replies).

The last row is the one to remember. If a tool offers to send DMs to your competitors' followers, close the tab. That's how accounts get restricted.

Meta also expects a way to reach a human. An account that only ever answers with a bot is breaking the rules, and annoying people at the same time.

## Decide What to Automate

Scroll through your last 100 DMs and sort them into piles. It takes about half an hour. For a small clothing brand, it could look like this:

| What they wanted | How many | What to do with it |
|---|---|---|
| Price or size of something in a post | 38 | Automate |
| Shipping times and countries | 17 | Automate |
| "Is this back in stock?" | 11 | Automate only if your stock page is up to date |
| Story replies and hearts | 14 | Leave them, or answer by hand |
| Where's my order? | 9 | Collect the order number, then a person |
| Something's wrong with my order | 6 | A person |
| Collaborations and influencers | 5 | A person, on Fridays |

Here, 55 out of 100 can be answered by a machine without anybody missing out. Another 9 can be started by one.

Look at the 14 story replies, too. Someone who sends a heart to your story doesn't want "Thanks for contacting us! Our opening hours are..." That's the fastest way to look like a robot, so make sure your automation stays quiet when there's no question.

## Pick a Way to Automate

There are three levels, and you can start with the smallest.

**1. Saved replies.** You type a shortcut and the full answer drops in. A person still presses send. It's free or nearly free, and if you get ten DMs a day, it's all you need.

**2. Keyword rules.** If a message contains "price", send the price list. It's quick to set up and works well for campaigns, such as "Send us the word LINEN for the size guide." It struggles with real sentences. "I paid the full price and the zip broke" also contains "price".

**3. An AI agent.** It reads the message, looks up the answer in your website or help pages, and writes a reply. It copes with typos, slang and two questions in one. It needs good content behind it and somebody who checks it at the start.

Many shops end up with a bit of each: saved replies for the team, one keyword for this month's campaign, and AI for everything people type in their own words.

## How to Set Up Automated DM Replies

### 1. Connect Instagram to your tool

Sign in with the account that manages the profile and approve the permissions it asks for. If something fails here, it's nearly always because the person signing in isn't an admin.

### 2. Write your answers down in one place

Prices, sizes, shipping countries, delivery times, returns. Put them on your website or in help articles, and not only in the automation tool. Then your bot, your team and your customers all read the same thing.

### 3. Write the first message

::copy First automated reply
Hey! This is Loom & Co's automated assistant. I can help with sizes, prices and shipping right away. If you'd rather talk to one of us, just say "person" and we'll jump in during shop hours (Mon to Fri, 9 to 5).
::end

Where the law requires it, a bot has to say that it's a bot. Meta names California and Germany, and recommends doing it everywhere. One short sentence covers it.

### 4. Write the short answers

DMs are small. If a reply needs scrolling, it's an email.

::copy Price question
The Alma jacket is $128 and comes in XS to XL. It runs a little large, so most people go one size down. Want the link?
::end

::copy Order question
Let me get someone to check that for you. Can you send me your order number? It starts with LC and it's in your confirmation email.
::end

### 5. Set up the handover

When the bot can't answer, or somebody asks for a person, the chat should land with a named teammate. The bot should then stop. Nothing is worse than a bot cheerfully offering a size guide while your colleague is apologizing for a lost parcel.

### 6. Test it from a friend's account

Use an account that doesn't follow you, so you see what happens with Requests. Ask a normal question, a badly spelled one, one it can't answer, and send a heart. The right reaction to the heart is nothing.

## What About Comments?

Half of the "price?" questions are under the post and not in your DMs. Meta lets a business send one private reply to a comment, within 7 days. After that you have to wait for the person to write back.

If you use this, make that one message count:

::copy Private reply to a comment
Hi Sofia, you asked about the green jacket: it's $128, and we have your size range in stock. Here's the page: loomandco.com/alma. Any questions, just ask me here.
::end

Answer in public as well, even with a short "It's $128, just sent you the link!" Ten other people are wondering the same thing and won't ask. Honestly, putting the price in the caption would save you most of this.

You'll need a tool that handles comments for that. MagpieReply doesn't. It answers direct messages only.

## Automating Instagram DMs With MagpieReply

If your DMs are mostly questions in people's own words, this is where [Magpie](/channels/messaging/) comes in. It answers from your product pages, help articles and files, and lists the sources. Before a reply goes out, a second model checks each claim. So if your page says $128 and a draft says $118, it gets stopped before a customer reads it.

To set it up, open **Channels**, choose **Instagram** and sign in. Then add your website in the **AI Agent** tab and set Instagram to **Draft**. For the first weeks, Magpie writes and you press send, right next to your email and WhatsApp messages. Once your team has sent at least 10 of those drafts, a replay test can unlock Auto: Magpie answers the same questions again and needs 90% or better.

What it won't do: answer comments, look up a Shopify order (that's still coming) or run giveaway campaigns with keywords. For order questions, it hands the chat over with a note for your team. It's in early access.

::magpie Answer DMs from your own content | Magpie drafts each reply from your product and help pages, and you decide what gets sent. | /channels/messaging/ | See Instagram in MagpieReply

## Check It After Two Weeks

- **How many chats ended without a person?** Read ten of them. Did the customer get what they wanted, or did they give up?
- **How long did the serious ones wait?** This number should drop. It's the reason you did all this.
- **What did people ask that the bot couldn't answer?** Write those answers on your website.
- **Did anything go unanswered for more than 24 hours?** If so, a person needs to answer it by hand, and soon.

## Conclusion

Automate the prices, sizes and shipping times. Keep people on lost parcels, complaints and anything with a feeling in it. And stay inside the 24 hours, because after that your bot isn't allowed to help.

Go and sort those 100 DMs. If more than half are the same three questions, you'll have your evenings back by next week.

## FAQ

### Is it allowed to automate Instagram DMs?
Yes, for professional accounts, through tools that use Meta's official API. You reply to people who wrote to you first, within the time limits, and with a way to reach a person.

### Can I automate DMs on a personal Instagram account?
No. The messaging API works with Business and Creator accounts. Switching is free.

### Can I send an automatic DM to new followers?
Following you doesn't count as sending you a message, so it doesn't open a window to write to them. Invite them to message you instead, in your bio or a story.

### Do automated replies hurt engagement?
We haven't seen Meta say so. What hurts is a bot that answers hearts with opening hours. Keep it to real questions.

### How fast should you reply to Instagram DMs?
Within a couple of hours while you're open, if you can, and always within 24. Questions before a purchase go cold quickly.

## Related Posts

- [How to Manage Customer Messages From Multiple Channels](/blog/how-to-manage-customer-messages-from-multiple-channels/)
- [How to Use WhatsApp for Customer Service](/blog/how-to-use-whatsapp-for-customer-service/)
- [How to Automate Repetitive Customer Questions](/blog/how-to-automate-repetitive-customer-questions/)
- [How to Reply to a Price Inquiry](/blog/how-to-reply-to-a-price-inquiry/)
- [Best AI Agents for Ecommerce](/blog/best-ai-agents-for-ecommerce/)
