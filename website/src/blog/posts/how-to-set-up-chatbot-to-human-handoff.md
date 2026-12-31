---
title: How to Set Up Chatbot to Human Handoff
desc: Set up chatbot to human handoff in 7 steps, with a trigger table, the note your team needs, what the bot should say, and how to handle nights and weekends.
keyword: how to set up chatbot to human handoff
kind: guide
topic: 62
group: Handoff and teamwork
published: 2027-01-19T09:10-05:00
checked: 2026-12-26
---
"I've connected you with our team. Someone will be with you shortly."

It's a promise, and the chatbot has no idea if anyone's going to keep it. Maybe the team's at lunch. Maybe the chat landed in a list that Dana used to watch, before Dana changed jobs. The customer sits there looking at three dots.

When people say they hate chatbots, this is often the moment they mean. They can live with a bot that doesn't know something. What they can't stand is explaining the problem to a bot, waiting, and then hearing a human say "Hi! How can I help you today?"

So a good handoff has to do three jobs: happen at the right time, reach the right person, and carry the story along with it. Let's set each one up.

::answer
To set up chatbot to human handoff, decide which situations need a person, send each one to a named team, and have the bot pass along a short note with what the customer wants and what's been tried. Then tell the customer who will reply and when, and stop the bot from talking once a person joins.

- Always hand over when someone asks for a person.
- Hand over after two failed answers. Don't wait for a fourth.
- Write a separate message for when nobody's working.
::end

## What Is Chatbot to Human Handoff?

Chatbot to human handoff is the point where a bot stops handling a conversation and a person takes over, in the same chat, with the history in front of them.

You may also see it called escalation, live agent transfer or human takeover. They all mean the same thing. What matters is the "in the same chat" part. If the bot says "please email support@", that's not a handoff. That's sending somebody to the back of another line.

## Step 1. Choose What Triggers a Handoff

There are two kinds of trigger. Some are about the topic, and some are about how the conversation is going. Bots are usually set up with the first kind and miss the second.

Here's what it could look like for a home cleaning company, where customers write about bookings, keys and the occasional broken vase:

| Trigger | Example message | Who gets it | How urgent |
|---|---|---|---|
| Asks for a person | "Can I talk to someone?" | Office | Normal |
| Access or safety | "Your cleaner left and the door won't lock" | Office manager | Right now |
| Damage | "There's a scratch on my hob" | Office manager | Today |
| Money back | "I was charged for a visit that didn't happen" | Billing | Today |
| Upset or repeated problem | "This is the second time nobody came" | Office manager | Right now |
| No answer in the content | "Do you clean narrowboats?" | Office | Normal |
| Two tries, still stuck | "No, that's not what I'm asking" | Office | Normal |

Look at the second row. Somebody's front door is open. If that goes into the same list as the narrowboat question, you've built a handoff that works on paper only.

Try to keep the table under ten rows. If everything is urgent, your team will treat nothing as urgent.

## Step 2. Send Each Handoff to a Real Person

"The team" isn't a person. For every row in your table, there should be an answer to the question: whose phone buzzes?

- **Pick one owner per type.** Billing problems go to whoever does billing, even if that's also the owner on Tuesdays.
- **Name a backup** for holidays and sick days.
- **Choose how they find out.** A new chat in an inbox is fine for "normal". For "right now", use something that makes noise, like a Slack message or a phone notification.
- **Give it a time limit.** If nobody picks it up in 10 minutes, someone else should hear about it.

In a small company all of these might be the same two people. Write it down anyway. The table is what the new person reads in their first week.

## Step 3. Make the Bot Write a Note

This is what separates a handoff from a transfer. Before the bot steps out, it should leave a few lines for whoever comes next.

Compare these two. Both are for the same customer:

> **Without a note:** New conversation assigned to you. 14 messages.

> **With a note:** Ms. Okoye, weekly clean, Thursdays. Nobody came today, second time this month. She wants either a visit tomorrow morning or this week free. She has not been promised either. Upset but polite.

With the second one, your office manager can start with "Hi Ms. Okoye, I'm so sorry about today. I can get someone to you at 9 tomorrow, and this one's on us." That's one message, and it's nearly solved.

Tell your bot exactly what the note should contain:

::copy Instruction for the handoff note
When you hand a conversation to a person, write a private note first. Keep it under 60 words and include:

- What the customer wants, in one sentence
- The facts they gave (name, date, address or booking number)
- What you already told them or tried
- What's still open
- Anything you promised, or "nothing promised"

Don't guess at the cause. Don't copy the whole chat.
::end

"Nothing promised" sounds fussy, but it's the first thing your team will want to know. Nobody likes learning from the customer that the bot has already offered them a free month.

## Step 4. Tell the Customer What Happens Next

The customer needs to hear three things: a person is coming, roughly when, and that they don't have to repeat themselves.

::copy During working hours
I'm passing this to Femi in our office, along with everything you've told me, so you won't need to explain it again. He'll reply here, usually within 15 minutes.
::end

::copy When you still need one detail
I'm getting someone from our billing team for you. While you wait, could you tell me the date of the visit you were charged for? It'll save you a message later.
::end

Give a time you can keep on a bad day. "Usually within 15 minutes" is fine if that's true. If it's more like two hours, say two hours. People plan around an honest number, and they can go and make dinner.

Skip "your message is important to us". Everybody knows what that means by now.

## Step 5. Decide What Happens at Night

Your handoff will be tested at 11 pm on a Sunday, so plan for that first.

The bot should know your working hours, and it should say something different outside them. The main choice is what to do with the few things that can't wait. For our cleaning company, a door that won't lock is a real emergency. A scratched hob isn't.

::copy Outside working hours
Our office is closed now and opens at 8 am tomorrow. I've left Femi a note with everything you've told me, and he'll reply to you here first thing.

If your home can't be locked or you've got water coming through somewhere, please call [number] now.
::end

There's a catch with messaging apps. On WhatsApp, you can only write freely for [24 hours after the customer's last message](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). After that you need an approved template. So a chat handed over on Friday at 6 pm, and answered on Monday at 9, is outside the window. If you work Monday to Friday, either have someone clear the WhatsApp handoffs on Saturday, or ask for an email address before the bot signs off.

Instagram and Messenger have [a similar 24-hour limit](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy), though a person replying by hand gets up to 7 days there with Meta's human agent tag.

## Step 6. Stop the Bot When a Person Joins

It sounds obvious, and it still goes wrong all the time. Your office manager types "let me check with the cleaner", the customer says "ok thanks", and the bot jumps in with "You're welcome! Is there anything else I can help you with?"

Set these rules:

1. Once a chat is handed over, the bot goes silent, even if the person hasn't replied yet.
2. The bot can come back only when the chat is closed, or when someone turns it on again on purpose.
3. If the same customer writes next week about something new, the bot may start fresh.

The first rule has a small downside. If your team takes an hour, the customer gets an hour of silence. That's a reason to fix the hour. A bot making small talk doesn't help.

## Step 7. Test It With Two Phones

Give one phone to a colleague and send them to another room. They're the customer. You're the office.

::checklist Handoff test
- Ask for a person in three different ways, including rudely
- Ask something the bot can't know, twice
- Report the most urgent thing on your list, and time how long until a phone buzzes
- Check that the note is there, and that you could reply using only the note
- Reply as a person, then have the customer write again. The bot should stay out
- Do it all once more outside working hours
::end

If your customers use more than one channel, repeat it on each. A handoff that works in website chat can behave differently by email, where there's no "waiting" and the customer's next message could come tomorrow.

## How to Tell if Your Handoff Works

Three numbers, once a month:

- **Time from handoff to the first human reply.** This is the wait the customer feels. Look at the slowest ones, since the average will hide them.
- **How often your team asks for something the customer already said.** Read 15 handed-over chats and count. It should be close to zero.
- **How many handoffs could the bot have handled?** If your people keep pasting the same link, that belongs in the bot's content. We go into this in [How to Improve an AI Agent's Resolution Rate](/blog/how-to-improve-an-ai-agents-resolution-rate/).

Don't set a target for fewer handoffs in the first few months. You'll get fewer, and you won't like how.

## Handoff in MagpieReply

In MagpieReply the bot and your team work in the same inbox, so there's no transfer between two systems. When a customer asks for a person, is upset, needs a refund or asks something your sources don't cover, Magpie tells the customer a teammate will reply, writes a note for your team and stops replying. After two answers, a customer who still needs help goes to your team as well.

You choose which team gets what, and rules can set the priority or label. If your people live in Slack, new conversations can open there as threads, and replies go back to the customer on the channel they used.

Two things to know: Magpie is in early access, and it isn't an on-call tool, so nobody's phone rings when something's urgent. For the front door that won't lock, keep an emergency number in your after-hours message.

::magpie See a handoff from your team's side | The whole conversation, the note and the customer's details are in one place. | /inbox/ | See the shared inbox

## Conclusion

Pick your triggers, put a name next to each, make the bot write a note, and be honest about how long it'll take. Then test it from another room.

If your bot is already live, do one thing before lunch: ask it for a human and start a timer.

## FAQ

### When should a chatbot hand over to a human?
Straight away when someone asks for a person, is upset, or has a problem involving money or safety. Also when the bot has tried twice without solving it, or doesn't have the answer in its content.

### Should you let customers skip the chatbot?
Yes. If somebody asks for a person, give them one. You can have the bot ask for one detail first, such as a booking number, as long as it doesn't become a condition.

### What if no one is available to take the chat?
Say so, give the time you'll be back, and collect a way to reach them. Then make sure those chats are the first thing somebody opens in the morning.

### What should a handoff note include?
What the customer wants, the key facts, what's been tried, what's still open and anything that was promised. Keep it short enough to read in ten seconds.

### Do I need a separate live chat tool for handoffs?
Not if your AI agent comes with an inbox, or works inside the help desk you already use. If the two are separate products, check that the full history and the note come across.

## Related Posts

- [Best AI Support Agents With Human Handoff](/blog/best-ai-support-agents-with-human-handoff/)
- [How to Use AI in Customer Service Without Losing the Human Touch](/blog/how-to-use-ai-in-customer-service-without-losing-the-human-touch/)
- [How to Offer 24/7 Customer Support With a Small Team](/blog/how-to-offer-24-7-customer-support-with-a-small-team/)
- [How to Respond to an Angry Customer](/blog/how-to-respond-to-an-angry-customer/)
- [How to Set Up a Shared Inbox](/blog/how-to-set-up-a-shared-inbox/)
