---
title: WhatsApp Business API Pricing in 2027, Explained
desc: WhatsApp Business API pricing for 2027: Meta's rates for 14 markets, what's free, three worked monthly bills, provider fees and seven ways to pay less.
keyword: whatsapp business api pricing
kind: guide
topic: 258
group: WhatsApp, Instagram and other channels
published: 2027-04-05T14:10-04:00
checked: 2026-12-31
---
Two shops each send 5,000 WhatsApp messages in a month. One pays Meta about $14. The other pays more than $680. Both numbers are correct, and once you see why, you can estimate your own bill on the back of an envelope.

The first shop answered questions from customers in Canada. The second sent offers to people in Germany. WhatsApp's price depends on where your customer's phone number is from and what kind of message you send, so "how much does a message cost?" has dozens of right answers.

You only need three or four of them. This guide shows how the pricing works from January 1, 2027, what's free, what companies add on top, and three complete bills with the math.

::answer
WhatsApp Business API pricing is per delivered message. Meta's rate depends on the customer's country code and the message type: marketing, utility, authentication or service. From January 1, 2027, a service reply costs $0.0034 in North America, $0.022 in the UK and $0.055 in Germany. Each number gets 1,000 free service messages a month.

- Marketing messages cost the most, often several times a normal reply.
- Messages customers send to you are free.
- Your inbox or API provider charges its own fee on top.
::end

## How Does WhatsApp Business API Pricing Work?

The WhatsApp Business API, which Meta calls the WhatsApp Business Platform, lets software send and receive messages on your number. The regular WhatsApp Business app on a phone is a separate, free product.

On the platform, [Meta charges](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) for each message it delivers to a customer. If a message isn't delivered, there's no charge. Until mid-2025 the price was per conversation, so be careful with older articles that talk about 24-hour conversation fees.

Your rate comes from two facts:

1. **The country code of the customer's number.** A French customer living in Texas with a +33 number is billed at the French rate.
2. **The type of message.** Every message belongs to one type and gets one charge.

| Message type | What it's for | Example | Charged? |
|---|---|---|---|
| Marketing | Offers, news, reminders to buy | "Our spring range is here" | Yes, from the first one |
| Utility | Updates about something the customer did | "Your order has shipped" | Yes, from the first one |
| Authentication | Login codes | "482913 is your verification code" | Yes, from the first one |
| Service | Normal replies to a customer | "Yes, we have it in blue" | After the first 1,000 a month |

The first three are **templates**: messages you write in advance and Meta approves. Service messages are free text, and you can only send them within 24 hours of the customer's last message. Meta calls that period the customer service window.

## WhatsApp API Rates by Country in 2027

These come from Meta's US dollar rate card that takes effect on January 1, 2027. Utility, authentication and service messages share one price in every market below.

| Customer's number is from | Marketing | Utility, authentication or service | 1,000 utility messages |
|---|---|---|---|
| North America | $0.025 | $0.0034 | $3.40 |
| United Kingdom | $0.0635 | $0.022 | $22.00 |
| Germany | $0.1365 | $0.055 | $55.00 |
| France | $0.0859 | $0.03 | $30.00 |
| Spain | $0.0707 | $0.02 | $20.00 |
| Italy | $0.0795 | $0.03 | $30.00 |
| Netherlands | $0.1597 | $0.05 | $50.00 |
| Poland | $0.0366 | $0.0122 | $12.20 |
| Brazil | $0.0625 | $0.0068 | $6.80 |
| Mexico | $0.0397 | $0.0085 | $8.50 |
| India | $0.009 | $0.0012 | $1.20 |
| South Africa | $0.0379 | $0.0095 | $9.50 |
| United Arab Emirates | $0.0576 | $0.0157 | $15.70 |
| Rest of Asia Pacific, such as Australia | $0.0842 | $0.0113 | $11.30 |

The full card has 47 markets, and Meta links it from the pricing page along with cards in 15 other currencies. Choose the currency carefully when you create the account, since Meta says it can't be changed on that account later.

Two details can surprise you. In some countries, Meta charges certain international businesses a higher authentication rate, so check that column if you send codes abroad. And Meta [doesn't currently deliver marketing templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits) to US phone numbers. The North American marketing price therefore matters for Canada, and a campaign to customers in Ohio won't arrive.

## What Is Free on the WhatsApp Business API?

Three things don't cost anything with Meta:

- **Messages from customers.** They can send you a hundred.
- **The first 1,000 service messages each month, per business number.** Leftovers don't carry over. This started on October 1, 2026, when Meta went back to charging for replies.
- **Messages after someone clicks your ad.** If a person writes to you from an ad that opens WhatsApp, on the Android or iPhone app, and you answer within the 24 hours, a free window opens. Meta's developer documentation says it may last up to 7 days. One of its older overview pages still says 72 hours, so check the "pricing" details in your own account before you plan a campaign around it.

Utility messages used to be free when they were sent inside the 24-hour window. Since October 1, 2026, they're charged there too.

::note Add a payment method first
Without a payment method in Meta's Billing Hub, your replies stop being delivered once the free 1,000 are gone. Customers just hear nothing. Adding a card takes a few minutes, so do it on the first day.
::end

## Three WhatsApp API Bills, Worked Out

These businesses are made up. The rates are the ones in the table above, and every total covers Meta's part only.

### A language school in Kraków: $2.93

Lingo Lab has one number. In a month, its two teachers send 700 replies and 240 class reminders, which are utility templates.

| Item | The math | Per month |
|---|---|---|
| Service replies | 700, all within the free 1,000 | $0 |
| Class reminders | 240 × $0.0122 | $2.93 |
| **Total** | | **$2.93** |

At this size, Meta's price isn't worth worrying about. The monthly fee of the inbox tool will be nearly the whole bill.

### A bike tour company in Valencia: $172.05

Rueda Libre sends 3,400 replies, 900 booking updates and one offer to 1,500 past guests, all with Spanish numbers.

| Item | The math | Per month |
|---|---|---|
| Service replies after the free 1,000 | 2,400 × $0.02 | $48.00 |
| Booking updates | 900 × $0.02 | $18.00 |
| One marketing campaign | 1,500 × $0.0707 | $106.05 |
| **Total** | | **$172.05** |

A single campaign costs more than a month of talking to customers. If only 500 of those guests live close enough to come back in the off season, writing to those 500 would save about $71.

### An online beauty store in Mexico: $998

Casa Niebla has two numbers, one for sales and one for support. Together they send 14,000 replies, 9,000 order updates, 3,000 login codes and 20,000 marketing messages.

| Item | The math | Per month |
|---|---|---|
| Service replies after 2,000 free | 12,000 × $0.0085 | $102.00 |
| Order updates | 9,000 × $0.0085 | $76.50 |
| Login codes | 3,000 × $0.0085 | $25.50 |
| Marketing | 20,000 × $0.0397 | $794.00 |
| **Total** | | **$998.00** |

The free 1,000 applies to each number, and this works because both numbers send well over 1,000 replies. If the support number sent only 300, the other 700 free messages would go unused.

Marketing is 80% of this bill. When somebody asks you to "cut the WhatsApp costs", the campaign list is the place to look.

## How to Estimate Your Own Bill

Take last month's numbers, or guess and double the guess. Then copy this:

::copy WhatsApp cost worksheet
Replies sent: ____ minus 1,000 for each number = ____ × service rate = ____
Order, booking and account updates: ____ × utility rate = ____
Login codes: ____ × authentication rate = ____
Offers and news: ____ × marketing rate = ____
Provider or inbox fee per month: ____
Provider's fee per message, in and out: ____ × ____ = ____
Total: ____
::end

Do it once per country if your customers are spread out. A business in Vienna with half its customers in Germany pays two different rates.

Count messages and leave conversations aside. If your team answers in four short bubbles, that's four messages. The quickest way to find your average is to open ten chats and count what your side sent.

## What Do WhatsApp API Providers Add?

Meta's fee is the same whoever you go through. Companies add a subscription, a fee per message, or both. We took these from the vendors' own price pages in December 2026.

| Option | Starts at | Fee per message on top of Meta | When it fits |
|---|---|---|---|
| Meta Cloud API | $0 | None | You have a developer |
| MagpieReply (ours) | $49 a month | None | AI answers and a team inbox for several channels |
| 360dialog | €49 per number | None | Direct access with support |
| Twilio | Pay as you go | $0.005 in and out | WhatsApp beside SMS in your own app |
| Telnyx | Pay as you go | $0.004 | Developers who also want calls |
| Kapso | Free, up to 2,000 messages | $0.002 above the plan limit | A small developer team |
| YCloud | Free for one person | None | Campaigns with a simple inbox |
| respond.io | $79 a month, paid yearly | None | Sales teams working in chat |
| Wati | $59 a month, paid yearly | Its own rate card | A first tool made for WhatsApp |
| Zoko | $49.99 a month | $0.015 per conversation on Starter | Shopify stores |
| Gupshup | No monthly fee | $0.001 in and out | High volume, with your own tools |

"In and out" is easy to miss. A provider that charges both ways bills you for messages from customers as well, even though Meta doesn't. For a support team, those are often half the traffic.

Our list of [WhatsApp Business API providers](/blog/best-whatsapp-business-api-providers/) describes each one, and [WATI pricing](/blog/wati-pricing/) looks at a vendor with its own message rates.

## What Does AI on WhatsApp Cost?

If AI from another company writes your replies, Meta treats them as service messages. They use the same free 1,000 and then the same rate. The AI vendor sends a separate bill, by conversation, solved question or monthly plan.

Meta also sells its own AI, Meta Business Agent. It costs $2.00 per million tokens, the small pieces of text AI reads and writes. Meta estimates 4 to 5 cents for each message, delivery included. Those messages don't get a free 1,000, and they're charged even in the free window after an ad click.

Compare the two with your own numbers. For 2,000 AI replies a month to customers in Spain, delivery through another vendor's AI costs 1,000 × $0.02 = $20 after the free tier, plus the vendor's price. Meta's agent would be roughly $80 to $100 in total.

## How to Pay Less for WhatsApp Messages

1. **Send one message where you used to send three.** Greeting, answer and next step fit in one bubble. If you're above the free tier, this can cut your reply cost by more than half.
2. **Check your marketing list first.** People who haven't read the last five offers cost as much as people who buy.
3. **Keep promotions out of order updates.** A template that mixes both counts as marketing. In the UK that turns a $0.022 message into one that costs $0.0635.
4. **Let ads start the conversation.** If you advertise anyway, an ad that opens WhatsApp gives you free messages for a few days.
5. **Ask providers for the total.** Get the fee per message, in both directions, and any markup on Meta's rates in writing.
6. **Know the volume discount.** Utility and authentication rates drop by 5% after a certain monthly amount. For utility in North America that begins above 80,000 messages, and in the UK above 100,000, so small businesses can ignore it.
7. **Consider keeping the phone app too.** Some providers support what Meta calls Coexistence, where the app and the platform share a number. Messages your team types in the app [stay free](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users), and only those sent through the platform are charged.

## When Do WhatsApp Prices Change?

Meta may change rates four times a year, on January 1, April 1, July 1 and October 1. It promises at least one month's notice for new rates and six months for a change to the way pricing works.

In this January's dollar card, rates for India and Indonesia go down and Colombia's utility, authentication and service rates go up. Put a reminder in your calendar for the first of each of those months, open the rate card, and compare your top three countries.

## Where MagpieReply Fits

[MagpieReply](/channels/messaging/) is our shared inbox with an AI agent, and it connects to a WhatsApp number through Meta or Twilio. You pay them for messages directly. We don't add a fee to each one. If you connect through Twilio, its $0.005 a message applies.

Our price is $49, $149 or $399 a month, based on how many conversations the AI answers. One credit covers everything Magpie answers in a conversation for 7 days. Replies your team writes or approves don't use any, and you can invite the whole team.

It doesn't send WhatsApp campaigns, so Casa Niebla would need another tool for its 20,000 offers. It suits a team whose WhatsApp is mainly questions, and it's in early access.

::magpie Answer WhatsApp without a fee per message from us | Your team and an AI agent share one inbox, and you pay Meta or Twilio directly for messages. | /channels/messaging/ | See WhatsApp in MagpieReply

## Conclusion

Three questions give you most of the answer: where are your customers, how many offers do you send, and how many replies go past the free 1,000? For a business that mainly answers questions, Meta's bill is usually small. For one that sends campaigns, it deserves a budget line of its own.

Fill in the worksheet with last month's numbers, then check that a payment method is on file. After that you'll know your costs better than most of the people selling you something.

## FAQ

### Is the WhatsApp Business API free?
Access to Meta's Cloud API has no monthly fee, and each number gets 1,000 free service messages a month. Templates and further replies are charged per delivered message, and most businesses also pay for a tool to work in.

### How much does one WhatsApp business message cost?
From January 1, 2027, between $0.0009 and $0.16 on Meta's US dollar card, depending on the country and type. A normal reply to a UK customer is $0.022, and a marketing message to the same person is $0.0635.

### Do I pay for messages customers send me?
Meta doesn't charge for them. Some providers do, so look for the words "inbound" or "in and out" on their price page.

### Why did my replies stop being delivered?
One common cause is a missing payment method. Meta delivers the 1,000 free service messages and then stops until the next month, or until you add a way to pay in Billing Hub.

### Is WhatsApp cheaper than SMS?
It depends on the country, because both are priced by destination. Ask your SMS provider for its rate to your main country and compare it with the utility rate above. Remember that a long SMS may be billed as several parts.

## Related Posts

- [14 Best WhatsApp Business API Providers in 2027](/blog/best-whatsapp-business-api-providers/)
- [How to Get the WhatsApp Business API](/blog/how-to-get-the-whatsapp-business-api/)
- [30 WhatsApp Message Templates for Business](/blog/whatsapp-message-templates-for-business/)
- [WATI Pricing](/blog/wati-pricing/)
- [How to Use WhatsApp for Customer Service](/blog/how-to-use-whatsapp-for-customer-service/)
