---
title: How to Set Up an AI Agent on WhatsApp
desc: Set up an AI agent on WhatsApp in 8 steps, from the number to the first live reply. Includes Meta's current rules, the real monthly cost and a test to run.
keyword: how to set up an ai agent on whatsapp
kind: guide
topic: 73
group: WhatsApp, Instagram and other channels
published: 2027-02-09T14:10-05:00
checked: 2026-12-26
---
WhatsApp is a tough place for a bad bot. On your website, people half expect the chat to be a robot. On WhatsApp you're sitting between their sister and the football group, so a clumsy menu that says "Press 3 for returns" stands out.

It's also a great place for a good one. Questions are short, people write at 10 at night, and most of what they ask is already on your website.

This guide walks through the whole setup, including two things that changed in 2026: what Meta allows, and what each reply costs.

::answer
To set up an AI agent on WhatsApp, you need a number on the WhatsApp Business Platform, an AI tool that connects to it, and content for the AI to answer from. Connect the number, add your sources, write a few rules, decide when a person takes over, and test with real questions. Start with a person approving each reply.

- The WhatsApp Business app alone isn't enough. You need the platform.
- AI replies count toward the 1,000 free service replies each number gets a month.
- Customers should know that they're talking to AI.
::end

## Is an AI Agent Allowed on WhatsApp?

Yes, if it's there to help your own customers.

Since January 15, 2026, Meta's terms [bar general-purpose AI assistants](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform) from the WhatsApp Business Platform. That's aimed at companies that offered a ChatGPT-style assistant inside WhatsApp. A shop whose bot answers questions about its own delivery times is still fine.

In practice, keep your agent on topic. If someone asks your bike shop's bot to write a wedding speech, it should politely say no. That's good for your costs, too.

## What You Need Before You Start

::checklist Have these ready
- A phone number you can use for the business, ideally one that isn't on someone's personal WhatsApp
- Admin access to your Meta business account
- A payment method for Meta's message charges
- An AI tool that connects to the WhatsApp Business Platform
- Help articles, a website or files that answer your most common questions
- One person who'll read the AI's replies every day for the first two weeks
::end

The last one gets skipped the most, and it matters the most.

You also have a choice to make about the tool. Meta sells its own AI, called Business Agent, at [$2.00 per million tokens](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). Meta puts that at about 4 to 5 cents a message. Or you can use a customer service tool with its own AI, which usually brings a team inbox and works on your other channels as well. We compare them in [Best WhatsApp AI Agents](/blog/best-whatsapp-ai-agents/).

## How to Set Up an AI Agent on WhatsApp

### Step 1. Connect the number

Your tool will send you to a Meta sign-in, where you pick the business account and the number. Some tools use a Twilio number instead.

If the number is already in use in the WhatsApp Business app, stop and ask the vendor two questions: can I keep using the app, and what happens to my old chats? With some tools you have to delete the number's existing WhatsApp account first, and you can't bring the chat backup along.

### Step 2. Add a payment method

Do it now, in Meta's Billing Hub. Without one, service replies stop after the first 1,000 each month. An AI agent will get you there faster than your team did, because it answers everyone.

### Step 3. Give it something to read

Connect your help center, website and policy files. Then check that your ten most common WhatsApp questions have a clear answer in there.

Look at your real messages for this, because people ask differently on WhatsApp. On email you get "I'd like to inquire about your return policy." On WhatsApp you get "can i send it back". A good agent handles both, as long as there's a page with the answer.

### Step 4. Tell it how to write

Left alone, an AI writes WhatsApp messages like emails. Give it a short brief.

::copy Instructions for a WhatsApp agent
You answer customers of [business] on WhatsApp.

Write one message, two or three short sentences. No greeting after the first message, no headings, no long lists.
Put the answer in the first sentence.
Answer only from the sources provided. If the answer isn't there, say you'll get a colleague and hand over.
Ask one question at a time. If a photo would help, ask for it.
If a message is only "hi" or a voice note you can't read, ask what they need help with.
In your first message, say that you're the AI assistant for [business] and that they can ask for a person at any time.
Don't discuss topics that have nothing to do with [business].
::end

"One message" is in there for a reason. Meta charges per message, so an agent that sends its answer as three separate bubbles costs three times as much to deliver.

### Step 5. Decide when a person takes over

Write down the moments when the AI should step back. Mine would be:

- The customer asks for a person
- They're upset, or they've asked the same thing twice
- The question is about a refund, a complaint or somebody's safety
- The answer isn't in your content

Then decide what happens at night. "I've passed this to the team, and they'll answer after 9:00" is a perfectly good reply at 23:00. Silence isn't. Remember that the clock is running: you have 24 hours from the customer's last message, and after that you'll need an approved template to reach them.

### Step 6. Say that it's AI

In the EU, chatbots [have to let people know](https://www.regulation-ai.eu/en/transparency-obligations/) they're talking to AI, a rule reported in force since August 2, 2026. Several US states have rules of their own. This isn't legal advice, so check what applies to you.

I'd do it even where nobody makes you. People forgive a bot that says it's a bot. They don't forgive finding out in message nine.

::copy First message
Hi! I'm the AI assistant at Vale Bikes. I can help with orders, repairs and opening hours, and you can ask for a person at any time. What do you need?
::end

### Step 7. Test it on your own phone

Send these from a phone that has never written to the business:

1. Your three most common questions, typed badly, the way people do.
2. A question that isn't in your content. It should hand over and not guess.
3. Two questions in one message.
4. A photo with no text.
5. "I want to talk to a human."
6. The same question in another language your customers use.
7. Something silly, such as a request for a poem.

Then check the team side. Did the handover reach a person, and did they get a note, or only a buzz?

### Step 8. Start with a person approving replies

For the first two weeks, let the AI write and let your team send. You'll see very quickly what it's good at. If your team sends nine out of ten drafts without a change, let it answer the simple topics by itself. If they rewrite every second one, the content needs work before the AI does.

## What an AI Agent on WhatsApp Costs

There are two bills: one from Meta for delivering messages, and one from your AI tool.

Say Vale Bikes has 600 WhatsApp conversations a month, all with customers in Brazil. The AI sends two replies in each, which makes 1,200. In 200 of them a person takes over and sends three more, which makes 600. That's 1,800 service replies in total.

**Meta's bill.** The first 1,000 are free, so 800 are charged. Meta's pricing page uses 0.68 cents a message for Brazil: 800 × $0.0068 = **$5.44**.

**The AI tool's bill** depends on how it charges:

| How AI is charged | The math for 600 conversations | A month |
|---|---|---|
| Per plan: MagpieReply Growth, 1,000 included | 600 fit in the plan | $149 |
| Per message: Meta Business Agent, 4 to 5 cents | 1,200 × $0.04 to $0.05 | $48 to $60 |
| Per outcome: Intercom's Fin, at $0.99 | 400 solved × $0.99 | $396, plus seats |

They aren't quite the same product. Our price is higher than Meta's, and it includes a team inbox with unlimited teammates and all your other channels. Meta's price covers the AI only, and its messages don't get a free 1,000, although your team's 600 replies would then all fit inside theirs. MagpieReply also has a 14-day free trial of Starter, which comes with 300 credits. That's enough for about the first two weeks of this example.

Do this with your own numbers before you sign anything. The delivery fee is almost never the problem. How the AI is charged nearly always decides the total.

## What to Check in the First Month

Read 20 conversations a week, picked at random. Then look at:

- **Handed over because the answer was missing.** Each one is a help article you haven't written.
- **People who asked for a human right away.** A few is normal. If it's half of them, your first message may sound like a menu.
- **Replies sent versus the 1,000.** Your AI tool or Meta's billing pages should show the count.
- **Conversations where the customer wrote again within a day.** The AI thought it was done, and the customer didn't.

## Setting Up Magpie on WhatsApp

In [MagpieReply](/channels/messaging/), the order is:

1. Open **Channels**, choose **WhatsApp** and connect the number through Meta or Twilio.
2. In the **AI Agent** tab, add your website, help articles and files.
3. Set your tone, your rules and when Magpie should hand over to your team.
4. Ask it questions in **Preview** until you like the answers.
5. Set WhatsApp to **Draft**, so a person sends each reply.

Every draft shows its sources, and a second model checks each claim against them. To switch WhatsApp to Auto, your team first sends at least 10 replies from its drafts, and Magpie has to score 90% or better when it answers those questions again. In Auto it steps back after two answers if the customer still needs help.

It's in early access. It answers questions and hands over, but it doesn't take orders, book appointments or send refunds.

::magpie Try Magpie on your WhatsApp number | It drafts, you approve, and every claim is checked against your own pages. | /channels/messaging/ | See WhatsApp and social

## Conclusion

Setting up the connection takes an hour. Getting an agent you'd trust with a customer takes about two weeks of reading its drafts, and there isn't a shortcut that I'd recommend.

Start with your ten most common WhatsApp questions. If your website answers all ten, you're most of the way there already.

## FAQ

### Can I use AI with the normal WhatsApp Business app?
AI tools from other companies generally need the WhatsApp Business Platform, because that's how software connects to your number. The app is made for people typing on a phone.

### Are AI replies on WhatsApp free?
The first 1,000 service replies per number each month are free, whether a person or a third-party AI wrote them. After that, Meta charges per delivered message. Your AI tool charges separately.

### Can the AI message customers first?
Only with a template that Meta has approved, and only people who agreed to hear from you. An AI agent is best at answering.

### Will Meta ban my number for using a chatbot?
Not for a customer service bot that answers questions about your own business. Trouble usually comes from spam, templates in the wrong category and restricted products.

### How long does it take to set up?
The technical part can be done in a morning if you have admin access to your Meta business account. Plan two weeks for testing and approving drafts before the AI replies by itself.

## Related Posts

- [Best WhatsApp AI Agents](/blog/best-whatsapp-ai-agents/)
- [How to Use WhatsApp for Customer Service](/blog/how-to-use-whatsapp-for-customer-service/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [How to Calculate the Cost of an AI Support Agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/)
