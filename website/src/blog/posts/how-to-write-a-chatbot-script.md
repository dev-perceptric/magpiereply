---
title: How to Write a Chatbot Script
desc: Learn how to write a chatbot script in 7 steps, with a full example you can copy, lines for when the bot is stuck, and advice for AI chatbots too.
keyword: how to write a chatbot script
kind: guide
topic: 295
group: Live chat and chatbots
published: 2027-04-24T09:10-04:00
checked: 2026-12-31
---
Writing a chatbot script is a lot like writing one side of a phone call. You know your lines. You can only guess at the other person's, and they'll surprise you by the second sentence.

The good news is that you've had this conversation hundreds of times already. Your best script is hiding in your old messages, and by the end of this guide you'll have pulled it out and turned it into something a bot can use.

We'll write one together for a made-up moving company called Two Vans. It has two vans, five movers and an owner, Rosa, who currently answers "how much to move a one-bedroom?" from the driver's seat.

::answer
To write a chatbot script, choose one goal, find out how customers really ask, and write the shortest path from hello to done. Ask one question at a time, offer buttons for common answers, and plan for the moments when people go off script. Then read it aloud and test it on someone who hasn't seen it.

- Keep each message to one or two short sentences.
- Give every question a way out, such as "I'm not sure".
- End by saying what happens next, and when.
::end

## What Is a Chatbot Script?

A chatbot script is the text your chatbot says, together with the rules for what it says next. It has lines ("What size is your home?") and branches ("If it's four bedrooms or more, get Rosa").

How much you need depends on your bot:

- **Button and rule-based bots** need the full script. They can only say what you've written.
- **AI chatbots** write their own sentences. They still need a script for tasks where the order matters, such as taking a quote request. For the rest, you give them good content and [clear instructions](/blog/how-to-write-instructions-for-an-ai-support-agent/).

The seven steps are the same for both. At the end we'll turn the finished script into a version for an AI bot.

## Step 1. Choose One Goal

Finish this sentence: "The chat went well if the customer ___."

For Two Vans it's "...left everything Rosa needs to send a price". That's one goal. "Got a price, learned about packing boxes and signed up for the newsletter" is three, and the customer only came for the first.

The goal gives you the end of the script, so you can now work backward. What does Rosa need to send a price? She says:

1. Moving from where, to where
2. How big the home is
3. Which floor, and whether there's an elevator
4. The date
5. A way to reach them

Five facts. Anything that isn't on this list doesn't go in the script. "How did you hear about us?" can wait until moving day, when Rosa can ask it in the van.

## Step 2. Collect the Words Customers Use

Open your last 30 messages on this topic and copy the first line of each. Rosa's look like this:

- "how much for a 1 bed flat"
- "hi do you do small moves, its just a sofa and some boxes"
- "need movers sat 14th URGENT"
- "whats your hourly rate"
- "can you take a piano"

You can learn a lot from five lines. Nobody says "relocation". Some people have a date before they have anything else. "Just a sofa" isn't a one-bedroom flat, so the size question needs an option for it. And there's a piano, which there always is.

Use these words in your script. If your customers say "flat", your bot shouldn't say "residential unit".

## Step 3. Write the Shortest Path First

Imagine the easiest customer in the world, who answers every question clearly. Write that conversation from start to finish before you worry about anybody else. Writers of this kind of thing call it the *happy path*.

::copy The happy path for Two Vans
BOT: Hi! I'm Two Vans' AI assistant. I can take the details for a moving quote, or answer questions about how we work. What do you need?
Buttons: [Get a quote] [Ask a question] [Talk to a person]

CUSTOMER: Get a quote

BOT: Happy to. Where are you moving from and to? The town or postcode is enough.

CUSTOMER: Leith to Dalkeith

BOT: Thanks. How big is the move?
Buttons: [A few items] [Studio or 1 bedroom] [2 bedrooms] [3 bedrooms] [Bigger]

CUSTOMER: 2 bedrooms

BOT: Got it. Are there stairs at either end, and is there an elevator?

CUSTOMER: 3rd floor no lift, new place is ground floor

BOT: Good to know, we'll bring an extra pair of hands. When would you like to move?
Buttons: [I have a date] [Sometime this month] [Not sure yet]

CUSTOMER: sat 14th

BOT: Last one. What's your name, and the best number or email for your quote?

CUSTOMER: Isla, isla@example.com

BOT: Thanks, Isla. That's a 2-bedroom move from Leith to Dalkeith, from the 3rd floor with no elevator, on Saturday the 14th. Rosa will email your quote by 6 pm today. She'll confirm then whether the 14th is free. Did I get everything right?
::end

A few choices in there are worth stealing:

- **It asks for one thing at a time.** Two questions in one message usually get one answer.
- **It has buttons where the answers are predictable** and a text box where they aren't. In a small [usability study](https://www.nngroup.com/articles/chatbots/) from 2018, participants wanted both.
- **It explains itself.** "We'll bring an extra pair of hands" tells Isla why she was asked about stairs.
- **It repeats the details at the end.** Mistakes get caught here, while they're still free.
- **It doesn't promise the date.** Only Rosa knows whether the 14th is open.

The contact question comes last on purpose. By then Isla has put in a minute of effort and knows what she'll get for her email address.

## Step 4. Write the Branches

Now let the other customers in. Go through the script line by line and ask, "What else might they say here?"

| At this point | They might say | The bot does this |
|---|---|---|
| Where to and from | "Edinburgh to Spain" | Says Two Vans only moves within Scotland, wishes them luck |
| Size | "Bigger" | Skips ahead to contact details, because Rosa visits large homes |
| Size | "just a piano" | Asks whether it's upright or grand, then hands over |
| Stairs | "why do you need to know?" | Explains that stairs change the time and the number of movers |
| Date | "tomorrow" | Gives the phone number, since a form is too slow |
| Contact | "I don't want to give my email" | Offers the phone number and opening hours |

Write only the branches you've seen or can easily imagine. Six is plenty for a first version, and real customers will show you the others within a week.

Look at the first row again. A script that says no kindly in the second message is doing people a favor. The unkind version asks Isla's cousin five questions and *then* tells him that Spain is too far.

## Step 5. Write Lines for When the Bot Is Stuck

This is the part most scripts leave out, and it's where people decide whether they like your bot. In the same study, participants preferred a bot that admitted it didn't understand over one that gave a plainly wrong answer. They were annoyed when it repeated itself.

So you need three different lines, used in order:

::copy When the bot doesn't understand
FIRST TIME
Sorry, I didn't get that. Is it about a quote, a move you've already booked, or something else?

SECOND TIME
I'm still not following, and I don't want to waste your time. Shall I pass this to Rosa? She'll see what you've written here.

IF THEY SAY YES
Done. She's usually back to people within two hours, between 8 and 6. What's the best way to reach you?
::end

::copy When someone asks for a person
Of course. I'm passing you to Rosa with everything you've told me so far. She'll reply here, usually within two hours. If you're moving today, call [phone] instead.
::end

::copy When someone is upset about a past move
I'm sorry to hear that. I'd like Rosa to deal with this herself. Could you give me your name and the date of the move, so she can find it right away?
::end

And make a rule: two misses, then a person. A third try has never cheered anybody up.

## Step 6. Read It Aloud and Cut It

Print the script and read it with a colleague. One of you is the bot. You'll hear the problems before you see them.

| First version | After reading it aloud |
|---|---|
| "Thank you for your interest in our moving services! In order to provide you with an accurate quotation, we require some information." | "Happy to. Where are you moving from and to?" |
| "Please specify the number of bedrooms in your current property." | "How big is the move?" |
| "Your request has been submitted successfully." | "Rosa will email your quote by 6 pm today." |
| "Invalid input. Please try again." | "Sorry, I didn't get that. Which town are you moving to?" |

As a rough guide, keep messages under 30 words, apart from the summary at the end. If one is longer, there are probably two messages in it, or a sentence you're fond of. Cut the one you're fond of.

Check the tone in the sad places too. "Awesome!" is fine after "I'm moving in with my girlfriend". It's awful after "we're clearing my father's house". If you can't be sure what comes before a line, keep the line neutral.

## Step 7. Test the Script on Real People

Give your phone to three people who haven't seen the script. Tell them, "You're moving house, get a quote", and then keep silent. That's the hard part.

::checklist Chatbot script test
- Did they reach the end without asking you anything?
- Where did they stop and think?
- What did they type where you'd expected them to press a button?
- Did they try to go back and change an answer?
- Try one-word answers, two answers at once, and a question in the middle
- Ask for a person at three different points
- Read the note that Rosa gets. Could she send a price without writing back?
::end

The last line is the true test. Rosa is a user of this script as well. If she has to ask "which floor was it?", something's missing.

Once it's live, read the first 20 conversations and mark the message after which people leave. If a third of them disappear at the stairs question, reword it or move it.

## How to Adapt Your Script for an AI Chatbot

An AI chatbot doesn't need word-for-word lines, and it sounds stiff if you force them on it. Give it the goal, the facts to collect and the rules. It'll cope with "sat 14th, 2 bed, Leith to Dalkeith, how much" in one go, where a button bot would ask Isla for all of it again.

Here's the same script as a set of instructions:

::copy The Two Vans script for an AI chatbot
WHEN TO USE THIS
Someone wants a price for a move.

GOAL
Collect what Rosa needs to send a quote. Don't give a price yourself.

COLLECT THESE, ONE AT A TIME
1. The towns they're moving from and to
2. The size: a few items, studio or 1 bedroom, 2, 3, or bigger
3. Stairs or an elevator at each end
4. The date, or a rough idea
5. Their name, and an email or phone number

Skip anything they've already told you.

RULES
- If the move goes outside Scotland, say we don't cover it and stop there.
- If the home has 4 or more bedrooms, skip to number 5 and say Rosa will arrange a visit.
- If there's a piano, a safe or anything very heavy, ask what it is and hand over.
- If the move is today or tomorrow, give them the phone number.
- Never say that a date is free. Rosa confirms it.

FINISH
Repeat the details in one or two sentences and ask if they're right. Say that Rosa will email the quote by 6 pm, or by noon the next day if it's after 4 pm.
::end

It's shorter than the button version, and it covers more. What you give up is control over the exact words, so test it a little more. Ask each question three different ways and see if it still follows the rules.

## Common Chatbot Script Mistakes

**Starting with the form.** Name, email, phone, *then* "how can I help?" You're asking for payment before you've opened the shop.

**No way back.** Somebody taps "3 bedrooms" by accident, and now they're stuck with it. Add "Change an answer", or let them type the correction.

**A dead end.** "Sorry, I can't help with that." And then? Each ending needs a next step, even if that's only a phone number.

**Trying to be funny in the wrong place.** Save the jokes for hello, and leave them out when something's gone wrong.

**Never opening it again.** Rosa buys a third van and starts covering northern England. The bot will go on telling people that she doesn't until somebody edits the script.

## Use Your Script in MagpieReply

In MagpieReply, which is our product, a script like Rosa's is called a procedure. You build it from small steps in plain sentences: ask or say something, look something up, choose a path with *if*, hand off to a team, and end. Magpie then works through it one message at a time.

A new procedure starts as a draft. You can chat with it yourself and publish it when it does what you meant. If you change your mind later, earlier versions are kept.

Magpie leads the conversation in its own words, so this suits the AI version of the script. It isn't a builder for button menus. It can't book the van either, so it collects the details and passes them to Rosa. And it's in early access, so please tell us when a step doesn't behave.

::magpie Turn your script into a procedure | Write the steps in plain words, test them in a private chat, then publish. | /features/procedures/ | See procedures

## Conclusion

A good chatbot script is short, asks for one thing at a time and always knows how to end. Most of the work is in listening to what your customers already say, and then taking out everything they don't need.

Start with your own version of "The chat went well if the customer ___." Fill in that blank, write the happy path underneath, and read it to somebody over lunch. You'll be surprised how close to finished it already is.

## FAQ

### How long should a chatbot script be?
Long enough to reach one goal, and that's usually four to seven messages from the bot. If yours needs more than about ten, see if some of the questions can wait for a person.

### What should a chatbot say first?
That it's an AI, what it can help with, and how to reach a person. We have [25 chatbot welcome messages](/blog/chatbot-welcome-messages-to-copy/) you can copy.

### Do AI chatbots need a script?
For ordinary questions, no. They answer from your content. For tasks with steps, such as quotes, returns or lead questions, a short script with the goal and rules makes them far more reliable.

### Should I use buttons or let people type?
Use both. Buttons are quick when there are a few likely answers. A text box catches everything you didn't think of.

### Can I write a chatbot script with ChatGPT?
It can give you a decent first version if you tell it your goal and paste in some real customer questions, with names and contact details removed. Then check each fact and read it aloud, because it doesn't know that you don't go to Spain.

## Related Posts

- [25 Chatbot Welcome Messages to Copy](/blog/chatbot-welcome-messages-to-copy/)
- [15 Chatbot Use Cases for Small Teams](/blog/chatbot-use-cases-for-small-teams/)
- [How to Qualify Leads With a Chatbot](/blog/how-to-qualify-leads-with-a-chatbot/)
- [How to Write Instructions for an AI Support Agent](/blog/how-to-write-instructions-for-an-ai-support-agent/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
