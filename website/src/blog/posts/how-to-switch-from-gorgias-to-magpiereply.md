---
title: How to Switch From Gorgias to MagpieReply
desc: How to switch from Gorgias to MagpieReply: a count to do first, how to save your messages and macros, how to move customers, and which stores should stay.
keyword: how to switch from gorgias
kind: guide
topic: 293
group: Switch tools
published: 2027-04-23T09:10-04:00
checked: 2026-12-31
---
Before you export a single thing, open your last 50 tickets and count how many times someone on your team used the Shopify panel. Looked up a parcel. Changed an address. Refunded a broken mug.

That number decides whether you should read the rest of this page.

Gorgias is built around the order. MagpieReply, our own product, isn't connected to Shopify yet, so it can't see an order, let alone change one. For some stores that ends the conversation, and we'd rather tell you now than after a weekend of moving. For others, most messages are about sizes, ingredients, shipping rules and wholesale, and a simpler tool with an AI that answers those could be a relief.

Let's find out which kind you are. Then we'll do the move together.

::answer
To switch from Gorgias to MagpieReply, first check how many tickets need order data, since MagpieReply doesn't connect to Shopify. If you're still happy to move, export your tickets month by month, download your macros, build a customer CSV, and set the AI up on your store's public pages. Then move email and chat, and give Gorgias 30 days' notice.

- **You can bring:** customers and macros, with some spreadsheet work
- **You keep as files:** old conversations, because there's no Gorgias importer
- **You lose:** order details and order actions next to the message
::end

## Step 1. Count Your Order Questions

Take those 50 tickets and put each one in a column.

| Type | Example | Can MagpieReply handle it? |
|---|---|---|
| Answered on your website | "Do your candles contain soy?" | Yes, the AI can answer |
| Needs a look at the order | "Where's my package?" | A person checks Shopify in another tab |
| Needs a change to the order | "Please cancel it" | A person does it in Shopify |
| Needs judgment | "It arrived broken, and it was a gift" | A person, with an AI draft if you like |

Now add up the two middle rows.

- **More than 25 of 50:** stay with Gorgias, or look at another tool made for stores. Your team would spend the day switching tabs.
- **10 to 25:** try it with one person for a week before you decide.
- **Fewer than 10:** you're a good match, so read on.

These cut-offs are our own rule of thumb. If you have a developer, there's a way to move the line: MagpieReply can call your own API, so a small service that returns an order's status would let the AI answer "where's my package?" for verified customers.

### What about the price?

Here's an invented shop, Tallow & Pine, which sells candles. It gets 700 tickets a month, and AI solves 100 of them.

| | Gorgias Basic with AI, monthly | MagpieReply |
|---|---|---|
| Plan | $90, with 300 tickets and 30 AI | $149 (Growth) |
| 400 extra tickets | 4 × $40 = $160 | No ticket limit |
| 70 extra AI answers | About $70 | 1,000 AI conversations included |
| Total a month | About $320 | $149 |

Gorgias doesn't charge per person, and neither do we, so team size doesn't change this. The AI numbers aren't the same thing, though. Gorgias counts what its AI solves, and we count each conversation where the AI replies. A store that solves 100 might see 250 conversations with an AI reply, which would still fit. Prices are from [Gorgias's pricing page](https://www.gorgias.com/pricing).

If your bill is $40 a month and everything works, keep it. There's nothing to fix.

## Step 2. Save Your Conversations, a Month at a Time

There's no importer for Gorgias in MagpieReply, so old tickets become an archive you can search. Getting a good one takes some care, because the two exports in Gorgias give you different things.

**The view export** makes a list: ticket number, customer, dates, tags. The messages themselves aren't in it. Gorgias says it can hold [up to a million tickets](https://docs.gorgias.com/en-US/export-tickets-from-gorgias-404844), and the download link works for 14 days.

**The drill-down export** in the statistics area includes the text of public messages. It covers only the [most recent 30 days of the period you choose](https://docs.gorgias.com/en-US/analyze-your-gorgias-metrics-with-the-drill-down-338008), and up to 100,000 tickets. Internal notes aren't included.

So for a year of history, you run the second one 13 times, each with a period of 30 days or less. It's dull work, and a playlist helps. Name the files like this and you'll thank yourself later:

::copy File names for your Gorgias archive
gorgias-messages-2026-01-01-to-2026-01-30.csv
gorgias-messages-2026-01-31-to-2026-03-01.csv
gorgias-ticket-list-all.csv
gorgias-macros.csv
gorgias-customers-clean.csv
gorgias-help-articles (folder)
::end

How far back should you go? Think about your return window, your warranty and what your accountant asks for. Many small stores can stop at one or two years. These files hold names and addresses, so keep them in a folder only a few people can open, and choose a date to delete them.

Internal notes need a different plan. If yours contain things like "always send her the fragrance-free version", copy those few into the customer's record by hand. They're the notes that make regulars feel known.

## Step 3. Build a Clean Customer List

We didn't find a button in Gorgias's help pages that exports all customers. Your ticket list has names and email addresses in it, and that's enough to work with.

1. Open the ticket list in a spreadsheet.
2. Keep the customer name and email columns, and delete the rest.
3. Remove duplicates by email, since one person may have ten tickets.
4. Delete addresses that aren't people, such as noreply@ and your shipping company.
5. Name the columns so that MagpieReply recognizes them, and save as CSV.

::copy First lines of a contacts CSV
name,email,phone_number,labels
Ana Ruiz,ana@example.com,+15550100123,wholesale
Tom Weller,tom@example.com,,
::end

If you use labels in the file, create them in MagpieReply first. A row with a label that doesn't exist gets rejected.

You could also export customers from your store itself, which will be more complete. Just remember that being a customer isn't the same as agreeing to marketing messages. Import people so you can recognize them when they write, and check the permission rules in your country before you send a campaign.

## Step 4. Move Your Macros

This is the nice part, because Gorgias has an [export for macros](https://docs.gorgias.com/en-US/import-and-export-macros-207786). Go to Settings > Productivity > Macros and export them as a CSV. You get the name, the text and the tags of each one.

MagpieReply can't read that file directly, so you'll paste the good ones in as canned responses. Your team then types a slash and the name to use one.

While you paste, look for the parts in curly brackets. Gorgias macros often pull in the order number or the tracking link, and those would come out empty or odd here. Compare:

| Gorgias macro | Rewritten |
|---|---|
| "Your order {order number} shipped on {date}. Track it here: {link}" | "Your order is on its way. The tracking link is in your shipping email. If you can't find it, tell me and I'll send it again." |

The second version works without order data, and it gives the customer something to do. For more to borrow, we have a list of [canned responses for customer service](/blog/canned-responses-for-customer-service/).

Rules are next. We didn't find an export for those, so take a screenshot of each rule you use and set it up again as an automation. You can start with three: assign wholesale messages, label returns, and send a reply outside business hours.

## Step 5. Teach the AI About Your Store

Your Gorgias AI knew your store partly through Shopify. Magpie, our AI agent, learns from pages and files, so give it these:

- your website (up to 50 pages from each site, read again every day)
- shipping, returns and warranty pages
- a size guide or ingredient list, as a PDF or a spreadsheet
- the answers your team gives most, saved as short articles

Your website may have hundreds of product pages, and only 50 fit. If product questions are common, put the facts people ask about into one spreadsheet, with a row for each product. That's easier to keep right as well.

As for the Gorgias help center, its articles [can't be exported](https://docs.gorgias.com/en-US/import-and-export-help-center-articles-5932800) from the app. Gorgias's docs say to email its support team. Ask early, or copy them by hand if you only have a few.

Then tell Magpie what to pass on. For a store, we'd start with this:

::copy Instructions for a store without order access
You can't see orders. Never guess where an order is or say it has shipped.

If someone asks about an order:
1. Tell them the tracking link is in their shipping email.
2. If they can't find it or it hasn't moved, ask for the order number and the email they used.
3. Pass the conversation to a person.

Always pass on: refunds, cancellations, address changes, damaged items, allergies and anyone who is upset.
::end

Keep the inbox in Draft mode at first, so a person reads every reply. Refund requests go to your team in any mode, because Magpie can't send money.

## Step 6. Switch the Channels

Start with the channel that has the least traffic, so mistakes stay small.

1. **Website chat.** Take the Gorgias chat off your theme, add ours, and send a message from your phone.
2. **Email.** Point your support address's forwarding to the new inbox. Test it with an outside account.
3. **Instagram, Messenger, WhatsApp and TikTok.** Connect each one and send a test. Do this early in the day, while both support teams are awake, in case a login has to be repeated.

Open tickets stay in Gorgias until they're solved. Most stores clear those within a week or two.

Please don't do this in November. If you sell gifts, February is lovely for it.

## Step 7. Cancel Gorgias

There are two dates to get right.

**The notice.** Gorgias's [terms](https://www.gorgias.com/legal/terms-of-service) ask for written notice at least 30 days before the end of your current term, on monthly plans as well. In practice, a monthly customer may pay for one more month after deciding.

**The switch-off.** You [turn off auto-renewal](https://docs.gorgias.com/en-US/cancel-a-gorgias-subscription-289527) under Settings > Account > Billing and usage, and you keep access until the renewal date. The terms also say your data can be requested for 45 days after the term ends. Treat that as a safety net, and have your own files ready first.

::checklist Before you turn off Gorgias
- Monthly message files are saved, and you've opened the first and the last
- Macros and help articles are out
- Special notes about regular customers are copied
- No open tickets are left
- The Gorgias chat is gone from every theme, including the backup theme
- Forms and "contact us" links lead to the new inbox
- Auto-renewal is off, and you have the confirmation email
::end

## What a Day Looks Like Afterward

At Tallow & Pine, "is this one safe for cats?" gets a drafted answer with the source beside it. Someone reads it and clicks send.

"Where's my order?" is slower than before. The AI asks for the order number, and a person looks in Shopify and replies. It takes about a minute, and it used to take 20 seconds. With 60 of those a month, that's 40 extra minutes, which this shop is fine with. With 600, it would be almost seven hours, and a shop like that should stay with Gorgias.

::magpie Test it on your own store pages | Add your shop's website and ask it your ten most common questions. It's free for 14 days, with no card. | /online-stores/ | See it for online stores

## Conclusion

The count from step 1 matters more than anything else here. If your messages are mainly about orders, Gorgias earns its price, and staying is a good decision. If they're mostly questions your website already answers, the move is a few days of careful copying.

So start with the 50 tickets. It takes 20 minutes and a cup of tea, and whichever way it goes, you'll know your customers' questions better than you did this morning.

## FAQ

### Can I import Gorgias tickets into MagpieReply?
No, there's no importer for Gorgias. You can export the messages from Gorgias as CSV files and keep them as an archive. Customers can come over with a contacts CSV.

### Does MagpieReply work with Shopify?
You can put the chat on a Shopify store and the AI can read your store's public pages. It isn't connected to your orders, so it can't look up, edit or refund one.

### Can Magpie answer "where is my order" questions?
Only in a general way, unless a developer connects your own order API. Without that, it collects the order number and passes the conversation to a person. Here's more on [answering those questions automatically](/blog/how-to-answer-where-is-my-order-questions-automatically/).

### How much notice do I have to give Gorgias?
Its terms say 30 days before the end of the current term, for monthly and yearly plans. Check your own order form too, since bigger accounts may have different terms.

### Will I lose my Gorgias data when I cancel?
You lose access to the app when the term ends. Export what you need before that date, and don't rely on asking for it later.

## Related Posts

- [Gorgias Alternatives for Online Stores](/blog/gorgias-alternatives-for-online-stores/)
- [Gorgias Pricing](/blog/gorgias-pricing/)
- [How to Automate Customer Service for a Shopify Store](/blog/how-to-automate-customer-service-for-a-shopify-store/)
- [Best E-commerce Help Desk Software](/blog/best-ecommerce-help-desk-software/)
