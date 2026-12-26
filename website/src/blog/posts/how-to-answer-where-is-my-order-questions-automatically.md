---
title: How to Answer "Where Is My Order" Questions Automatically
desc: How to reduce WISMO tickets. Prevent "where is my order" questions with better emails, answer the rest automatically, and know when a person should step in.
keyword: how to reduce wismo tickets
kind: guide
topic: 83
group: Online stores
published: 2027-01-11T15:35-05:00
checked: 2026-12-26
---
Support teams have a nickname for this one: WISMO, short for "where is my order?" When a question gets its own acronym, you know people are tired of it.

It's an odd kind of question, too. You don't know anything the customer couldn't look up themselves. You open the order, copy the tracking number, open the courier's website, read "In transit", and type "It's in transit!" A minute or two each, thirty times a day.

So it's a perfect thing to automate, and there are two ways to do that. The first is to answer the question before anyone asks. The second is to let software look up the order and reply. You'll want both, in that order, and this guide covers each of them, including which tools can really do the lookup.

::answer
To reduce WISMO tickets, tell customers where their order is before they wonder: a delivery date in the confirmation email, a message when it ships, and another one if it's late. Then answer the questions that remain with a tool that can read your orders and the courier's tracking.

- A chatbot that only reads your website can't tell anyone where their parcel is.
- Send lost, damaged and "marked as delivered" cases to a person.
- Track WISMO messages as a share of orders, so you can see it dropping.
::end

## Why Do Customers Ask Where Their Order Is?

The parcel usually isn't even late. People write at the moments when they've heard nothing and start filling the gap by themselves:

1. **An hour after ordering,** if no confirmation has shown up. Did it work? Did I pay twice?
2. **Two or three days later,** when it's still "processing" and nobody's said what that means.
3. **When the tracking stops moving.** The label was made on Monday, it's Thursday, and the page still says "label created".
4. **On the day it was meant to arrive,** at about 6 pm.
5. **When the tracking says delivered** and the doormat says otherwise.

In the first four, the answer is a message you could have sent yourself. Only the fifth needs an investigation. That's why prevention does more here than any AI.

## Part 1: Answer Before They Ask

### Put a real date in the confirmation email

"Thanks for your order! We'll let you know when it ships" is where most WISMO tickets are born. Tell them when.

::copy Confirmation email
Subject: We've got your order. It should arrive December 8 to 10

Hi Ana,

Thanks! We're packing your order now, and it leaves our warehouse tomorrow, December 3.

It should be with you between Tuesday, December 8 and Thursday, December 10. You'll get a tracking link when it ships.

Need to change something? Reply before 9 am tomorrow and we can still catch it.
::end

The date goes in the subject line, because that's what she'll search her inbox for on the 7th.

### Explain what the tracking is about to say

Couriers write for couriers. "Label created" looks like progress to them, and to your customer it looks like nothing's happening. So say it first.

::copy Shipping email
Subject: Your order is on its way

Hi Ana,

Your parcel left us this afternoon. Here's your tracking link: example.com/track/FG-10411

It may say "label created" until tomorrow evening. That only means the courier hasn't scanned it yet. After that it should update once or twice a day.

We still expect it between December 8 and 10.
::end

### Own up to delays first

If you know that an order is going to be late, the customer should hear it from you. Pick a trigger, such as "no scan for four days" or "one day past the promised date", and send a short message with a new date. We've got wording for this in our guide to [late delivery complaints](/blog/how-to-respond-to-a-late-delivery-complaint/).

### Make the tracking page easy to find

People lose emails. Give them a page where they can type an order number and an email address and see the status. Link it from your menu or footer as "Track my order", in those words, and from the chat window as well. "Shipment information portal" won't be found by anyone.

### Look at your promise

If your product page says "ships in 24 hours" and you pack three days a week, you're writing your own tickets. "We ship on Mondays, Wednesdays and Fridays" is honest, and it answers the question for good.

## Part 2: Answer the Rest Automatically

Some people will always ask. They don't read emails, or they're at work and would rather type six words into a chat. There are three levels of automation for them.

**Level 1: an automatic reply with a link.** A rule spots words like "tracking" or "where is my order" and sends your tracking page. It takes ten minutes to set up, almost every inbox can do it, and it covers the easy cases.

**Level 2: a self-service page or menu.** The customer picks their order from a list and sees the status. Nothing is generated, so nothing can be made up.

**Level 3: an AI agent with access to your orders.** It understands "hey any news on my boots??", finds out who's asking, looks up the order and explains what's going on in a normal sentence. This is the one that feels like service.

### Which tools can look up an order?

This is where people get caught. A lot of AI agents are trained on your website, and your website doesn't know where Ana's boots are. Ask that kind of bot and the best you'll get is your shipping policy. The worst is a guess.

From the vendors' own pages, read in December 2026, these can work with order data:

| Tool | What it does with orders | Price |
|---|---|---|
| [Shopify Inbox](https://help.shopify.com/en/manual/inbox/assigning-your-ai-staff-member) | Its AI agent checks orders after the customer signs in, for chat on your store | Free with a Shopify plan |
| Tidio | Native Shopify actions on the Growth plan | From $63/month, billed yearly |
| Gorgias | Orders inside the ticket on every plan. Its AI answers, and can cancel an order from Basic up | From $40/month |
| Richpanel | Order tracking and returns through a self-service portal | Ask them. The prices on its page didn't agree with each other |
| Yuma AI | Works on top of your help desk with Shopify, WooCommerce and Magento | From $14,400/year |
| MagpieReply | Can't look up orders yet. It's ours, and it's here so you don't have to wonder | From $49/month |

For a small Shopify store, I'd try Shopify Inbox first because it's free, and move to Tidio or Gorgias when questions also come in by email and Instagram. Yuma starts at 12,000 resolutions a year, so it only makes sense when you're counting orders in the thousands.

### What the reply should say at each stage

"In transit" isn't an answer. The customer wants to know when it'll be there and whether to worry. If your tool lets you write instructions or set replies by status, this is a good table to give it:

| Status | What to tell the customer | Who handles it |
|---|---|---|
| Not packed yet | The day it ships, and that they can still change it | Automatic |
| Label created | It's packed and waiting for the courier's first scan | Automatic |
| Moving | Where it is, and the expected date | Automatic |
| No scan for 4 days or more | It's slower than it should be, and we're checking | A person, with the details collected |
| Out for delivery | It should be there today, usually by the evening | Automatic |
| Delivered, "but I don't have it" | Check with neighbors, then we'll sort it out | A person |
| Returned to sender | Is the address right? | A person |

::copy Instructions for an AI agent that can read orders
When a customer asks where their order is:
1. Confirm who they are with their order number and email before you share anything.
2. Look up the order and its latest tracking status.
3. Say in one sentence where it is and when we expect it. Include the tracking link.
4. If there's been no scan for 4 days, if it's marked as delivered and they don't have it, or if it's coming back to us, don't explain it away. Hand over to a person with the order number, the last scan and what the customer said.

Never guess a delivery date. If the tracking doesn't show one, say so.
::end

Step 1 matters more than it looks. An order page has a name, a home address and a list of what somebody bought. "Hi, where's my mom's order?" is a sweet question, and it still needs a check.

## How to Measure WISMO

Divide the number of "where is my order" messages by the number of orders you shipped in the same period. Counting only the messages will fool you, since they go up whenever sales do.

Say you shipped 800 orders in October and got 96 of these messages. That's 12%, or roughly one in eight customers wondering where their stuff is. In November you add the date to the confirmation email and explain "label created". You ship 1,100 orders and get 77 messages. The count barely moved, but the rate went from 12% to 7%.

At 3 minutes each, those 77 take just under 4 hours a month. If you hadn't changed anything, it would've been 132 messages and more than 6 and a half hours. That's a helpful number to have when you're looking at a $63 tool, because now you know what it could save you.

A label on each conversation, "WISMO" or "order status", is all you need to count them.

## Where MagpieReply Helps Today

If you came here for order lookups, MagpieReply isn't the answer yet. Magpie, our AI agent, can't track parcels or open Shopify orders. That's the next thing we're building for stores.

It's useful for the questions around it. "How long does shipping to Canada take?", "Do you deliver on Saturdays?" and "What happens if my parcel gets lost?" are all on your shipping page, and Magpie answers from there on chat, email, Instagram and WhatsApp. A rule in the inbox can also catch order questions, label them, send your tracking link and assign them to whoever's on shipping today. When a chat goes to a person, it comes with a note, so your first message doesn't have to be "Could you tell me your order number?"

::magpie Shipping questions, answered from your own pages | Magpie handles delivery times, costs and returns. Order lookups are on the way. | /online-stores/ | See Magpie for online stores

## Conclusion

Send the date before they ask, translate the courier's language, and be first with bad news. That takes care of a big part of your WISMO tickets, and it costs nothing. After that, a tool that can read your orders will clear most of what's left.

You could change the confirmation email today. Add one line with a date in it, and count the messages again next month.

## FAQ

### What does WISMO mean?
It stands for "where is my order?" Support teams use it for any message that asks about the status of a delivery.

### Can an AI chatbot track orders?
Only if it's connected to your store's orders, and ideally to the courier too. A chatbot that's trained on your website can explain how long shipping takes in general. It can't say where one parcel is.

### What is a good WISMO rate?
There's no official number, and it depends on what you sell and how far it travels. Compare yourself with last month. If fewer of your customers have to ask, you're doing it right.

### Should you send tracking updates by text or email?
Use the one your customers read. Email is fine for the confirmation and the shipping notice. Texts work well for "it's coming today", and you'll need permission to send those.

## Related Posts

- [How to Respond to a Late Delivery Complaint](/blog/how-to-respond-to-a-late-delivery-complaint/)
- [How to Automate Customer Service for a Shopify Store](/blog/how-to-automate-customer-service-for-a-shopify-store/)
- [Best AI Agents for Ecommerce](/blog/best-ai-agents-for-ecommerce/)
- [How to Reduce Support Ticket Volume](/blog/how-to-reduce-support-ticket-volume/)
- [How to Automate Repetitive Customer Questions](/blog/how-to-automate-repetitive-customer-questions/)
