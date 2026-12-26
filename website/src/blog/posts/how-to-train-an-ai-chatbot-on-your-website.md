---
title: How to Train an AI Chatbot on Your Website
desc: Learn how to train an AI chatbot on your website, which pages to add or leave out, why some pages come back empty, and how to check what it learned.
keyword: how to train an ai chatbot on your website
kind: guide
topic: 48
group: Set up an AI agent
published: 2026-12-27T11:20-05:00
checked: 2026-12-26
---
"Trains on your website in minutes" is on the homepage of nearly every chatbot tool. It's true, too. You paste a link, a progress bar fills up, and the bot starts talking about your business.

What the progress bar doesn't tell you is which pages it read, which ones came back blank, and that it now believes you're still running the summer sale from two years ago.

Your website was written for people who scroll, look at pictures and ignore the outdated bits. A chatbot does none of that. So before you paste the link, spend an hour on what's behind it.

::answer
To train an AI chatbot on your website, add your website address to the chatbot tool and let it read your public pages. Choose the pages that answer customer questions, leave out old posts and duplicates, and check that prices, hours and policies are written as text. Then ask it 20 real questions and fix the pages behind any wrong answer.

- Most tools have a page limit, so spend it on help, pricing and policy pages.
- Text inside images, PDFs and pop-ups is often missed.
- Pick a tool that rereads your site on its own.
::end

## What "Training" a Chatbot Means

The word is a bit misleading. You aren't teaching a model anything new. The AI model stays exactly as it was.

What happens is closer to giving a new colleague a well-organized binder:

1. The tool visits your pages and saves the text.
2. It splits that text into short passages and indexes them by meaning, so "can I bring my kid?" finds a page about age limits.
3. When someone asks a question, it finds the few passages that fit best.
4. The model writes an answer from those passages.

This is good news for you. There's no long training run and no data science. If an answer is wrong, you change the page, the tool reads it again, and the answer changes.

It also means the bot can only be as good as the few passages it finds. If your page about age limits says "please see our full terms", that's what it has to work with.

## 1. List the Pages You Have

Open your sitemap (usually yoursite.com/sitemap.xml) or your page list in WordPress, Wix or whatever you use. Most people are surprised by what's in there.

Say you run a climbing gym. You think of your website as about 12 pages. The sitemap shows 140: class pages, coach bios, four years of blog posts, an events page for every competition since 2021, and two versions of the pricing page because someone tested a new design.

Now sort them into three piles:

| Pile | Climbing gym examples | Why |
|---|---|---|
| **Keep** | Prices, opening hours, first visit, age rules, classes, party bookings, waiver, parking, refund policy | Customers ask about these every day |
| **Fix, then keep** | Class timetable (it's an image), party prices (in a PDF), FAQ from 2023 | Right topic, but the bot can't read it or it's out of date |
| **Leave out** | Old competitions, blog posts, coach bios, the second pricing page, tag and category pages | They add noise, or they contradict the good pages |

The gym ends up with 26 pages to keep. Going from 140 to 26 feels like throwing away knowledge. It makes the bot better, because there's less for it to confuse.

Page limits push you the same way. SiteGPT's first plan covers 1,000 pages, but it counts a "page" as 2,500 characters, so one long page can use up several. MagpieReply reads up to 50 pages per website. Chatbase allows 40 MB of content per agent. Check how your tool counts before you feed it everything.

## 2. Turn Pictures and PDFs Into Text

This is where most "why doesn't it know our hours?" problems come from. A crawler reads text. It usually skips:

- **Text inside images.** The timetable you designed in Canva, the price board photo, the infographic.
- **Files linked from a page.** The PDF menu, the size chart, the terms and conditions.
- **Content that loads late.** Prices pulled in by a widget, reviews, a booking calendar.
- **Anything behind a login.** Member pages, your customer portal.

There's an easy way to check. Open the page, press Ctrl+F (or Cmd+F on a Mac) and search for the price or the time. If your browser can't find it, the bot probably can't either.

It works the other way round less often: some text you can find in your browser is loaded by a script after the page opens, and simpler crawlers miss that. If a page looks fine to you and comes back empty in the tool, that's the reason. Paste that content in by hand or upload it as a file.

For the climbing gym's timetable, the fix is a plain table on the page under the pretty image. People who use screen readers will thank you as well.

## 3. Rewrite the Lines a Bot Can't Use

A lot of website copy is written to sound nice. That's fine for the hero section and a problem for the bot.

Here's the gym's "first visit" page as it was:

> New to climbing? You're in the right place! Our friendly team will get you set up with everything you need for an unforgettable first session.

And here's what customers ask about first visits: do I need to book, what does it cost, what do I wear, can my 6-year-old come?

The rewrite keeps the welcome and adds the facts:

> New to climbing? You don't need to book. Come any day before 8 PM, and allow 20 minutes for the safety briefing. A first visit costs $24, including shoes and chalk. Wear something you can stretch in. Children need to be 5 or older, and anyone under 14 has to have an adult in the building.

All four questions are answered, and it's better for visitors too, who came for the price and had to phone to get it.

A few small habits help a lot:

- Put the topic in the sentence. "It costs $24" is useless when the passage gets cut out and read alone. "A first visit costs $24" survives.
- Name what the rule applies to. "No refunds" on what? Day passes, memberships, parties?
- Add the date or season when something changes. "Summer hours, June 1 to August 31."

## 4. Remove the Contradictions

Search your own site for the facts that matter most: your prices, your refund period, your opening hours. Put each one into Google with `site:yourwebsite.com`, like this:

::copy Searches that find contradictions
site:yourwebsite.com refund
site:yourwebsite.com "opening hours"
site:yourwebsite.com $ month
site:yourwebsite.com cancel
site:yourwebsite.com free
::end

If two pages disagree, the bot has to pick one, and it may pick differently on Tuesday than it did on Monday. Fix the wrong page, delete it, or at least keep it out of the bot's reach.

"Free" is a sneaky one. It turns up old trials, old offers and that free shipping month everyone forgot about.

## 5. Add the Website and Check What Came Back

Now paste the address into your tool. Then, before you ask it anything, open the list of pages it read and look for three things:

- **Is everything from your Keep pile there?** Pages that aren't linked from anywhere often get missed.
- **Are there pages with almost no text?** Those are the image and script pages from step 2.
- **Is anything there that shouldn't be?** Staging pages, a test product, last year's Black Friday.

If a whole section is missing, your site may be blocking crawlers. Look at yoursite.com/robots.txt, or ask whoever runs your site. Some firewalls and bot blockers stop these tools too, and you may need to allow the crawler.

## 6. Ask It 20 Questions

Use questions from your real inbox. For every answer, look at the source the bot used as well as the answer. A right answer from the wrong page is luck, and it'll run out.

| Question | What you're checking |
|---|---|
| how much is it for 2 adults and a kid | Can it combine two prices? |
| are you open on new years day | Does it know the exception, or only normal hours? |
| can my son come, he's 4 | Does it apply the age rule and say no? |
| do you have a sauna | Does it admit there isn't one? |
| i want to cancel my membership | Does it pass this on? |

The sauna question is the important one. A bot that's only seen what you do offer has to work out that "not mentioned" means "ask a person", and a weak one will invent a sauna. If that happens, read [how to stop AI chatbots from making things up](/blog/how-to-stop-ai-chatbots-from-making-things-up/).

## 7. Keep It Up to Date

Your prices will change in March and you'll have forgotten about the bot. Two things protect you.

First, choose a tool that rereads the site on a schedule, and find out how often. On some tools it depends on the plan. SiteGPT, for example, starts automatic refresh on its Growth plan.

Second, change facts on the page and nowhere else. If you also typed your prices into the bot's instructions, you now have two places to update and you'll miss one.

::checklist Before you turn it on
- Every price, time and policy is text on a page
- Old offers and duplicate pages are deleted or left out
- Each keep page shows up in the tool with real text in it
- 20 real questions asked, with sources checked
- You know when the tool reads your site again
- Questions with no answer go to a person
::end

## Train Magpie on Your Website

In MagpieReply, our own product, it goes like this. Open AI Agent, then Content, choose Website and paste your address. Magpie reads up to 50 pages, and it starts with the ones that sound like help, contact, shipping, returns and pricing. Blog posts and product listings come last, so a big site doesn't use up the limit on the wrong things. You can add up to 5 websites, and it reads each one again every day.

For the PDF party prices, upload the file (up to 20 MB). For a timetable that only exists as an image, write a snippet, which is a short answer you type in. Every reply lists the sources behind it, so you can see which page to fix.

It has the same blind spots as other crawlers: images are skipped, and pages that need scripts to show their text may come back nearly empty. Check the list after the first read.

::magpie Add your website | Magpie reads your pages, keeps up with changes and shows its source for every reply. | /features/knowledge/ | See how knowledge works

## Conclusion

Training an AI chatbot on your website is mostly a tidy-up of the website. The upload takes a minute. Choosing 26 good pages out of 140 and getting the prices out of the pictures is the work, and you get a clearer site out of it even if you never launch the bot.

Start with the Ctrl+F test on your pricing page. It takes ten seconds.

## FAQ

### How long does it take to train an AI chatbot on a website?
Reading the site usually takes a few minutes. Give yourself a few hours for sorting pages, fixing the ones it can't read, and testing.

### How many pages does an AI chatbot need?
Fewer than you'd think. For a small business, 20 to 50 pages that clearly answer common questions do more than several hundred that mostly don't.

### Can I train a chatbot on part of my website?
Yes, in most tools. You can usually add a single section such as yoursite.com/help, or remove pages after the first read. Start there if your site is large or messy.

### Will the chatbot learn from conversations by itself?
It depends on the tool. Some suggest new answers based on how your team replied. I'd keep a person between the suggestion and the bot, so one odd favor to one customer doesn't become policy.

### What if I have a help center as well?
Use both, but treat the help center as the main source, because its articles are already written as answers. We cover that in [how to train an AI agent on your help center](/blog/how-to-train-an-ai-agent-on-your-help-center/).

## Related Posts

- [How to Train an AI Agent on Your Help Center](/blog/how-to-train-an-ai-agent-on-your-help-center/)
- [How to Add an AI Chatbot to Your Website](/blog/how-to-add-an-ai-chatbot-to-your-website/)
- [Best AI Chatbots Trained on Your Own Website](/blog/best-ai-chatbots-trained-on-your-own-website/)
- [How to Structure a Knowledge Base for AI](/blog/how-to-structure-a-knowledge-base-for-ai/)
- [How to Stop AI Chatbots From Making Things Up](/blog/how-to-stop-ai-chatbots-from-making-things-up/)
