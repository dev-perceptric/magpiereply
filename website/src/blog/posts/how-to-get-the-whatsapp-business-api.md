---
title: How to Get the WhatsApp Business API
desc: How to get the WhatsApp Business API step by step: what to have ready, three ways to sign up, keeping your number and chats, first-week limits and costs.
keyword: how to get whatsapp business api
kind: guide
topic: 282
group: WhatsApp, Instagram and other channels
published: 2027-04-17T14:10-04:00
checked: 2026-12-31
---
Good to know before you begin: there's no application form, no interview and no waiting list. For many small businesses, getting the WhatsApp Business API means logging in with Facebook, typing a phone number and entering a six-digit code.

The slow part comes before that. Which number should you use? What happens to five years of chats? Does your nephew need to write code? Choose badly and you might lose your message history in under a minute, with no undo.

So we'll spend a little time on the choices and then walk through the sign-up screen by screen. If you have a phone number and your business details at hand, you can usually finish the sign-up part in one sitting.

::answer
To get the WhatsApp Business API, pick a phone number that can receive a call or text, then sign up through a tool or provider that offers Meta's built-in sign-up, or directly in Meta's developer dashboard. You log in, verify the number, create a business portfolio, choose a display name and add a payment method.

- A software tool is the easiest route if nobody on your team codes.
- To keep using the phone app on the same number, ask for "Coexistence".
- Access is free. Meta charges for certain messages, and tools charge a fee.
::end

## What Is the WhatsApp Business API?

API stands for application programming interface, a way for two programs to talk to each other. The WhatsApp Business API lets your software send and receive WhatsApp messages. Meta now calls the whole thing the WhatsApp Business Platform, and the part you connect to is the Cloud API, which runs on Meta's own servers.

The API has no app of its own and no chat screen. It's more like a phone line with no phone attached. You add the "phone", which is an inbox, a chatbot or your own program.

## Do You Need the API?

You might not. Here's an honest check:

| Your situation | Better choice |
|---|---|
| One or two people answer from a phone | The free WhatsApp Business app |
| A small team shares one phone and it works | The app with linked devices |
| Three or more people answer, and chats get missed | The API with a shared inbox |
| You want AI to answer from your website | The API with a tool, or Meta's own agent in the app |
| You want automatic order or booking messages | The API |
| Your own software should send messages | The API, set up directly |

If you're in one of the first two rows, [using WhatsApp Business with multiple users](/blog/how-to-use-whatsapp-business-with-multiple-users/) shows how to get more out of the app before you pay for anything.

## What You Need Before You Start

::checklist Have these ready
- A Facebook login that will still belong to the business in two years
- Your legal business name, address, email and website
- A phone number you own, with country and area code
- Someone next to that phone to read out a code
- A privacy policy on your website
- A payment card for Meta's message fees
- A display name customers will recognize
::end

The first item causes the most trouble later. If an intern or an outside agency signs up with their own account, they control your WhatsApp. Use the owner's login, and then invite the others.

The privacy policy isn't optional either. [WhatsApp's business policy](https://whatsappbusiness.com/policy/) asks every business to have one.

## Which Phone Number Should You Use?

Meta's [phone number rules](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers) are short. You must own the number, it needs a country and area code, and it has to be able to receive a voice call or a text. Short codes, the five- or six-digit numbers used for texting, don't qualify.

You have three choices, and this is the decision to sleep on:

### A new number

This is the cleanest route. Nothing gets lost, and you can test in peace while the old number keeps working. Your landline can do it too, since the code can arrive by voice call. The drawback is that customers have to learn it.

### Your current WhatsApp number, moved over completely

Customers keep writing to the number they know. But you first have to delete the WhatsApp account on that number, and [your chats go with it](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/migrate-existing-whatsapp-number-to-a-business-account). The number then lives on the platform and can't be used in the normal app. It can still make calls and send texts like before.

### Your current number, in both places

Meta calls this [Coexistence](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users). You keep the WhatsApp Business app and connect the platform to the same number, and messages show up on both sides. If you agree to share them, up to six months of one-to-one chats can be copied over.

Your tool has to support it, and the app must be up to date. A few things change:

- Broadcast lists in the app become read-only.
- Disappearing messages, view-once photos and live location are turned off for one-to-one chats.
- Group chats aren't copied to the tool.
- Computers linked to the app are disconnected, and you link them again.

For most small businesses with a well-known number, it's the gentlest way in. Ask the vendor this exact question before you buy:

::copy Question for a WhatsApp tool
Hi, our number is active in the WhatsApp Business app and we'd like to keep using the app. Do you support Coexistence for numbers from [country]? Will our last six months of chats be copied, and what stops working in the app?
::end

## How to Get the WhatsApp Business API Through a Tool

This route suits teams without a developer. The tool uses Meta's own sign-up window, called Embedded Signup, so you create the account yourself and it belongs to you.

### Step 1. Choose the tool

Decide who will use it every day, and pick for them. Our [list of WhatsApp Business API providers](/blog/best-whatsapp-business-api-providers/) compares 14, with their fees. If the tool has a trial, connect a spare number first.

### Step 2. Open the connection and log in

Find WhatsApp in the tool's channel settings and press Connect. A Meta window opens. Log in with the business login you prepared, and read what you're allowing the tool to do.

### Step 3. Enter and confirm your number

Type the number and choose a text or a call. If it's a landline with a phone menu, the automatic call can't press 1 for reception, so switch the menu off for ten minutes.

If the number is already in the Business app and your tool supports Coexistence, you'll get a QR code to scan with that phone instead.

### Step 4. Create your business portfolio

A business portfolio is Meta's folder for everything your company owns on its platforms. If you advertise on Facebook, you probably have one. Choose it here, so you don't end up with two.

### Step 5. Choose a display name

This is the name customers see, so use the one on your door. "Tilde Bookbinding" is good. "Best Books 24/7 Official" may be refused later, because Meta checks the name against its guidelines when your sending limit goes up.

### Step 6. Add a payment method

Meta gives each number 1,000 free service messages a month and charges for the rest. Without a way to pay, replies stop when the free ones run out. Some providers bill you for Meta's fees themselves, so ask who sends the invoice.

### Step 7. Send three tests

From a phone that isn't connected to the business, send a text, a photo and a voice note, and answer each one. Then check your profile, the way a customer would: name, picture, address, opening hours.

## How to Get the WhatsApp Cloud API Directly From Meta

If you have a developer, you can skip the provider and its fee. In short, [Meta's guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started) goes like this:

1. Register as a developer with a Facebook account.
2. Create an app in the dashboard and pick the use case for connecting with customers through WhatsApp.
3. Link or create a business portfolio. Meta sets up a test account and a test number for you.
4. Send your first test message from the API Setup page. Testing doesn't need a card.
5. Add your real number and verify it.
6. Swap the temporary access key for a permanent one, and store it like a password.
7. Set up a webhook, the address where Meta delivers incoming messages.

Getting a test message out can take under an hour. A place for your team to read and answer messages is the real project, and that part never quite ends. Unless WhatsApp is part of your own product, a ready-made inbox will usually cost less than the developer's time.

## What Are the Limits in the First Weeks?

A new business starts small. You can begin conversations with [250 different people](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits) in any 24 hours. Answering people who wrote to you first doesn't count.

The limit rises to 2,000 after you verify your business with Meta, or after you deliver 2,000 good-quality messages to different people in 30 days. After that it grows by itself, to 10,000, then 100,000, then no limit. All your numbers share it.

To verify, look for business verification in your Meta business settings. You'll be asked for documents that show your legal name and address, so check that they match what you typed. A missing "Ltd" is a silly reason to wait another week.

You also start with up to 2 numbers, and verified businesses can have 20.

## What Will It Cost?

Tilde Bookbinding, a workshop we made up, is in Rotterdam. It has one number, and a month looks like this: 1,300 replies, 150 "your book is ready" messages and one workshop invitation to 200 people.

| Item | The math | Per month |
|---|---|---|
| Replies after the free 1,000 | 300 × $0.05 | $15.00 |
| Ready for pickup messages | 150 × $0.05 | $7.50 |
| Workshop invitation | 200 × $0.1597 | $31.94 |
| **Meta's part** | | **$54.44** |
| Inbox tool, for example | One plan | $49.00 |
| **Total** | | **$103.44** |

The Netherlands has some of Meta's highest rates. The same month with customers in Canada would come to about $6.53 for Meta's part. All rates are for January 1, 2027, and [our pricing guide](/blog/whatsapp-business-api-pricing-explained/) lists more countries.

## Common Problems and How to Fix Them

**"This number is already registered."** It's still active in a WhatsApp app or with another provider. Delete that account if you can live without its chats, or use Coexistence. After deleting, give it a few minutes.

**The code never arrives.** Try the call instead of the text. If the number belongs to an online phone service, check that it accepts calls from abroad.

**Your account gets restricted right after sign-up.** Read the email from Meta, then check that your website is online, shows the same business name and has a privacy policy. You can appeal, and most answers come within two days.

**Replies fail after a day.** The customer's 24 hours are over, and you need an approved [message template](/blog/whatsapp-message-templates-for-business/).

**Your old provider won't let go.** You own the number, and Meta has a process for moving numbers between providers. Ask both companies for the steps in writing, and plan the move for a slow morning.

## Connecting Your Number to MagpieReply

[MagpieReply](/channels/messaging/) is our inbox and AI agent. It isn't an API provider, so it won't suit a developer who wants to build. For a team that wants to answer WhatsApp together, go to Channels, choose WhatsApp and sign in with Meta, or enter the details of a number you have at Twilio.

Your chats then arrive beside your email and website chat. Magpie can draft replies from your own pages, and each chat shows when its 24-hour window ends. You pay Meta or Twilio for messages, and we don't add a fee to each one. Plans start at $49 a month with every teammate included. If your number is active in the WhatsApp Business app, ask us about Coexistence before you connect it.

If you need campaigns, a product catalog in WhatsApp or orders from Shopify in the same screen, one of the other providers will fit you better.

::magpie Bring your number, invite the team | Connect WhatsApp with a Meta sign-in or a Twilio number, and answer from one shared inbox. | /channels/messaging/ | See how it connects

## Conclusion

Most of the work is deciding. Pick the number, decide what should happen to your old chats, and choose who owns the login. Once those are settled, the screens go by quickly.

If you're unsure, take the careful route: connect a spare number to a tool with a free trial and send yourself a few messages. You'll learn more in twenty minutes than from any sales call, and the number your customers know stays exactly where it is.

## FAQ

### Can I get the WhatsApp Business API for free?
Yes, access is free if you connect to Meta's Cloud API directly. You pay for templates and for service messages beyond 1,000 a month, plus the tool or developer you use.

### How long does it take to get WhatsApp API access?
The sign-up can be done in one sitting if your number and business details are ready. Verifying your business with Meta takes longer, but you can already send and receive messages while you wait.

### Do I need a registered company?
Meta asks for business information when you sign up, and for documents if you want to verify. Small and one-person businesses can start with the lower limits. Which papers count depends on your country.

### Can I use the API and the WhatsApp Business app together?
Yes, through Coexistence, if your provider supports it. Without it, a number works in one place or the other.

### Do I need a developer?
Not if you use an inbox tool or a provider with a ready-made screen. You need one if you connect to the Cloud API yourself.

### Will I get a verified badge?
No, it doesn't come with the API. Business verification raises your limits, and the badge next to your name is a separate program.

## Related Posts

- [14 Best WhatsApp Business API Providers in 2027](/blog/best-whatsapp-business-api-providers/)
- [WhatsApp Business API Pricing in 2027, Explained](/blog/whatsapp-business-api-pricing-explained/)
- [How to Set Up an AI Agent on WhatsApp](/blog/how-to-set-up-an-ai-agent-on-whatsapp/)
- [30 WhatsApp Message Templates for Business](/blog/whatsapp-message-templates-for-business/)
- [Best WhatsApp Shared Inbox Tools](/blog/best-whatsapp-shared-inbox-tools/)
