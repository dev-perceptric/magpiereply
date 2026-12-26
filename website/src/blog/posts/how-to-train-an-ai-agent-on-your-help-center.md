---
title: How to Train an AI Agent on Your Help Center
desc: Train an AI agent on your help center the right way. Find the articles you're missing, rewrite the ones AI trips over, and keep every answer current.
keyword: how to train an ai agent on your help center
kind: guide
topic: 49
group: Set up an AI agent
published: 2026-12-27T17:05-05:00
checked: 2026-12-26
---
A help center is the best thing you can give an AI agent. The articles are already questions and answers, they're about your product and nothing else, and someone on your team knows who wrote them.

It's also usually written for a reader who can find their own way. "Go to the settings page we mentioned above." "As with the previous version." "Contact us if this doesn't work." A person copes with that. An AI agent gets handed one paragraph from the middle of the article and has to answer a customer with it.

So connecting the help center takes a minute, and making it work well takes a couple of afternoons. Here's what to do with them.

::answer
To train an AI agent on your help center, connect your published articles, then compare them with the questions customers send you. Write the missing articles, give each one a single topic, and make sure every section makes sense when it's read alone. Check answers by the article they came from, and have the agent reread your articles as they change.

- Your top 20 questions matter more than your total number of articles.
- Keep internal notes and unreleased features out.
- Treat every handoff as a hint about the next article to write.
::end

## Why a Help Center Works So Well for AI

When a customer asks something, the agent searches your articles for the passages that match and writes a reply from them. We explain the mechanics in our [guide to training on a website](/blog/how-to-train-an-ai-chatbot-on-your-website/), and they're the same here.

A help center has three advantages over a website, though:

- **Titles that match questions.** "Change your billing date" sits very close to "how do i move my billing day".
- **One place to fix things.** When the agent gets something wrong, there's an article to edit and a person who owns it.
- **Statuses.** Drafts, published, archived. A good tool reads only the published ones, so you control what the agent knows by pressing Publish.

It has one weakness: it only covers what somebody once thought to write down. That's step one.

## 1. Match Your Articles to Real Questions

Pull the 20 questions you get most. If your help desk has labels or topics, use those. If it doesn't, read 100 conversations and count.

Then find the article that answers each one. Say you make invoicing software for freelancers, with 62 articles in your help center. A slice of the result might look like this:

| Question | Times last month | Article | Does it answer? |
|---|---|---|---|
| How do I change my invoice number? | 41 | Customizing invoices | Partly, it's one line near the bottom |
| Why was my client charged a fee? | 38 | None | No |
| Can I send an invoice in euros? | 29 | Multi-currency invoicing | Yes |
| How do I cancel? | 26 | Managing your plan | Says "contact us" |
| Does it work with my accountant's software? | 22 | Exports and integrations | Yes, but lists an app you dropped |

Of those five, only one is ready. And it's the kind of thing you'd never spot from the help center itself, because 62 articles looks like plenty.

Meanwhile there are probably 20 articles nobody has needed this year. Leave them alone for now. They're not hurting anyone as long as they're correct.

## 2. Write the Missing Articles First

In the example, "Why was my client charged a fee?" comes in 38 times a month and has no article. Until you write one, the agent will either pass on all 38, or answer from the nearest thing it finds, which might be your own subscription pricing. That's worse.

You don't have to write it from scratch. Your team has answered it 38 times, so take the best reply and clean it up.

::copy Help article template for AI and people
Title: [the question, in the words customers use]

[The direct answer in one or two sentences, with the number or the yes/no in it.]

This applies to: [plans, countries, versions, roles]

Steps:
1. [Where to click, from the starting screen]
2. [...]

If it doesn't work: [the most common reason and what to do]

You can't: [the thing people hope for and it doesn't do]
::end

That last line does more than it seems to. Help articles nearly always say what the product can do. When a customer asks for something it can't, the agent finds no matching passage and has to guess whether silence means no. "You can't change an invoice number after the invoice is paid" ends the guessing.

## 3. Make Each Section Work on Its Own

This is the edit that matters most for AI, and it's easy to do once you see it.

The agent doesn't read the whole article. It gets a few passages, often a heading and the text beneath it. So read each section as if someone had cut it out with scissors.

Here's a section from "Customizing invoices":

> **Numbers**
> You can change this in the same place. It'll apply from the next one, so don't worry about the ones you've already sent.

Change what? In which place? Next what? With the article around it, it's clear. Alone, it's a riddle. The rewrite:

> **Change your invoice number**
> To change your invoice number, open Settings, then Invoices, and edit "Next invoice number". The new number applies from your next invoice. Invoices you've already sent keep their old number.

While you're there:

- **Split the giants.** If "Managing your plan" covers upgrading, downgrading, pausing, cancelling and refunds, make it five articles. The customer who wants to cancel shouldn't get a paragraph about upgrading.
- **Say which plan or version.** "Available on Pro" belongs next to the feature, in the same paragraph.
- **Describe the screenshots.** The agent can't see the arrow in your image. Write "the gear icon in the top right".
- **Use the customer's words once.** Your product says "remittance". Your customers say "payment". Put both in.

## 4. Sort Out Old and Conflicting Articles

Two articles about the same thing is common after a redesign. Somebody wrote "Exports (new)" and nobody archived "Exporting your data".

Sort your articles by last updated date and start with the oldest. For each: is it still true, and is there a newer one? Archive freely. Old release notes can go too, since they describe how things worked at the time, and an AI can't tell that "at the time" is over.

Also decide what must never be in there. If your help center mixes public and internal articles, check that the internal ones have a different status or live somewhere else. Assume anything the agent can read may end up in front of a customer.

## 5. Connect It and Check the Sources

Now connect the help center. If it comes from the same tool as your AI agent, that's often automatic. If it lives somewhere else, you'll either use an import or add its web address, as you would with a website.

After it's read, count. If you have 62 published articles and the tool says 48, find the missing 14 before going on. Private categories and articles nobody links to are the usual suspects.

Then take your top 20 questions and ask them all. Next to each answer, note the article it came from:

- **Right answer, right article.** Done.
- **Wrong answer, right article.** The article is unclear. Back to step 3.
- **Wrong answer, wrong article.** The titles are too similar, or the right one is missing.
- **No answer.** Either there's a gap, or the article uses words your customers don't.

Sorting the failures like this tells you what to fix. "It got 15 out of 20" doesn't.

## 6. Turn Handoffs Into Articles

Once the agent is live, it will find every hole in your help center for you. Each time it says "let me get someone" because it had no source, that's an article request with a real customer attached.

Pick a time, maybe Friday morning, and go through the week's handoffs. If a question came up three times and has no article, write one. If it came up once, skip it.

For the invoicing company, it could look like this. In week one, the agent passes on 90 conversations. 38 are about that client fee. They publish one article on Friday, and the following week most of those don't need a person. No setting changed. Somebody wrote 150 words.

::checklist Friday help center check
- Read this week's handoffs and count the topics
- Write or fix one article for the biggest one
- Update anything touched by this week's product changes
- Archive one article that's out of date
- Ask the agent the new question and check its source
::end

## Train Magpie on Your Help Center

MagpieReply comes with a help center on your own domain, and Magpie, our AI agent, reads every published article in it. It rereads them every 15 minutes, so a fix you publish at 10:00 is in its answers by about 10:15. Drafts stay private. Each reply shows your team which articles it used.

If your help center is on another platform, add its address under AI Agent, Content, as a website. Magpie reads up to 50 pages from it and checks again every day. With more than 50 articles, look at the import options on the same page or point it at the section your customers use most.

There's also an Answers page that lists what customers ask most, shows which of those your content already answers, and asks you about the rest. It's a quicker way to build the table in step 1. Magpie won't rewrite unclear articles for you, though, and it can't tell that an article is wrong if nothing contradicts it. That still takes someone who knows the product.

::magpie Give Magpie your articles | Publish an article and Magpie can answer from it about 15 minutes later. | /features/knowledge/ | See how knowledge works

## Conclusion

If you've kept a help center for years, you've already done most of the training. What's left is checking it against what people ask today, and rewriting the bits that only make sense from the top of the page.

Do the top five questions this week. If four of them aren't ready, as in our example, you've just found out why customers keep writing in.

## FAQ

### How many help articles do you need to train an AI agent?
Enough to cover your 20 most common questions. That can be 15 good articles. A new company can launch an agent with ten and add one every week from what people ask.

### Can an AI agent use a help center on another platform?
Usually, yes. If the articles are public, most agents can read them like a website, and some can import them directly from platforms like Zendesk. Private articles need an import or a file upload.

### Should AI read internal articles too?
Only if you'd be fine with a customer reading them. Agent-facing notes like "offer 20% if they threaten to leave" shouldn't be anywhere near a customer-facing bot.

### Do you need to rewrite your whole help center for AI?
No. Start with the articles behind your top 20 questions and leave the rest until something goes wrong with them. The changes that help AI, like clear titles and direct answers, help human readers as well.

### How often should the agent reread your help center?
At least daily. More often is nicer if you ship changes a lot, or if you want to fix an article and see the effect the same morning.

## Related Posts

- [How to Structure a Knowledge Base for AI](/blog/how-to-structure-a-knowledge-base-for-ai/)
- [How to Write a Help Article](/blog/how-to-write-a-help-article/)
- [How to Create a Help Center](/blog/how-to-create-a-help-center/)
- [Best AI Knowledge Base Software](/blog/best-ai-knowledge-base-software/)
- [How to Improve an AI Agent's Resolution Rate](/blog/how-to-improve-an-ai-agents-resolution-rate/)
