---
title: Is AI Customer Service GDPR Compliant?
desc: Is AI customer service GDPR compliant? It can be, if you set it up well. The 8 things to have in place, vendor questions, and a privacy notice to copy.
keyword: is ai customer service gdpr compliant
kind: guide
topic: 296
group: Keep AI answers accurate
published: 2027-04-24T14:10-04:00
checked: 2026-12-31
---
A customer in Lyon types "where's my order?" into your chat, along with her name, her address and, because she's chatty, the news that she's just had knee surgery.

An AI reads all of it and answers. Is that allowed?

In most cases it can be, yes. The GDPR, Europe's privacy law, doesn't forbid AI. It asks you to have a good reason for using people's data, to tell them, to keep it safe, and to be able to show your work. A chatbot with a badge on its website doesn't do that for you, and a careful small shop can manage it.

This guide takes you through eight things to have in place, with text you can copy. We read the rules in the law itself, and we'll say where our own product leaves gaps.

::answer
AI customer service can be GDPR compliant, but no tool is compliant by itself. You need a legal reason to use the data, a clear privacy notice, a data processing contract with the vendor, a lawful way to send data abroad, and a person involved in big decisions. You stay responsible for these, even when a vendor runs the AI.

- The GDPR covers people in the EU even if your company isn't there.
- Ask the vendor for its contract, its list of subcontractors and its data locations.
- Since August 2026, the EU's AI Act also requires chatbots to say that they're AI.
::end

::note Please check with a professional
This is general information, and we aren't your lawyers. Your situation depends on your industry, your countries and your contracts. For a real decision, ask a privacy lawyer or your data protection officer.
::end

## Does the GDPR Apply to Your Support Chat?

Probably, if you serve people in Europe. [The GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) covers companies established in the EU. Under Article 3, it also covers companies elsewhere that offer goods or services to people who are in the EU. A shop in Texas that ships to Spain and shows prices in euros should assume it's covered. Companies outside the EU may also have to name a representative inside it (Article 27).

And support messages are full of personal data. Article 4 describes it as any information about a person who can be identified. A name counts. So do an email address, an order number tied to a person, and "I'm the one who called about the blue sofa on Tuesday".

### Who is responsible for what?

Three words come up all the time:

- **Data subject:** the person the data is about. Here, your customer.
- **Controller:** whoever decides why and how the data is used. That's you.
- **Processor:** a company that handles the data for you. That's normally your support tool, along with the AI company behind it.

You can hand over the work. The responsibility for choosing well and giving clear instructions stays with you.

## 8 Things to Have in Place

### 1. A legal reason

Every use of personal data needs one of six reasons, listed in Article 6. For support, two do most of the work:

- **Contract.** The person bought something, and you need their data to help with it.
- **Legitimate interests.** You have a fair business reason, and it doesn't outweigh the person's rights. Answering a general question can fit here. Write down why you think so.

You don't automatically need consent for each AI chat. Many people expect it, because consent is the word everyone knows. It may still be needed for other things, such as marketing messages.

### 2. A privacy notice that mentions the AI

Article 13 says what people must be told when you collect their data. That includes the purpose, the legal reason, who receives the data, whether it leaves the EU, how long you keep it, and what rights they have.

If your notice was written before you added a chatbot, it's likely out of date. Here's a paragraph to adapt:

::copy Privacy notice text for AI support
When you contact our support team, we use your message, your contact details and, if needed, your order details to answer you.

An AI system may read your message and write or suggest a reply. A person can take over at any time, and you can ask for one.

Our legal basis is {performing our contract with you / our legitimate interest in answering questions quickly}.

We use {support tool} for this, and it uses {AI provider} to run the AI. {Your data may be processed in {country}, under {safeguard}.}

We keep support conversations for {period}, then delete them.

You can ask to see, correct or delete your data, or object to how we use it, at {email}. You can also complain to your data protection authority.
::end

### 3. A contract with your vendor

Article 28 says you may only use processors that give enough guarantees, and that there must be a binding contract. It's usually called a **DPA**, short for data processing agreement. It has to cover what data is handled, why and for how long, along with security, help with customers' requests, and deletion at the end.

The vendor also needs your permission to bring in other companies, which are called **subprocessors**. For an AI tool, the AI model provider is normally one of them. So ask for that list and read who's on it.

### 4. A lawful way to send data abroad

Many AI companies are in the United States. Sending personal data there from the EU is possible, and it needs a basis. There are two common ones:

- **The EU-US Data Privacy Framework.** The [European Commission says](https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/eu-us-data-transfers_en) data can flow freely to US companies that take part. You can look a company up on the [official list](https://www.dataprivacyframework.gov/list).
- **Standard contractual clauses.** These are ready-made contract terms from the Commission that you'll often find inside a DPA. Article 46 lists them as a safeguard.

As an example of what this looks like, [Anthropic's data processing addendum](https://www.anthropic.com/legal/data-processing-addendum), from the company behind the Claude AI models, includes those clauses, links to a list of subprocessors, and gives customers 15 days to object to a new one.

### 5. Less data

Data minimization, in Article 5, means using only what you need. It's the principle that helps most with AI, because the AI can't leak or misuse something it never received.

- Don't ask for a date of birth if an order number is enough.
- Hide card numbers and ID numbers before the AI reads the message.
- Give the AI one customer's record, never the whole list.
- Decide on a deletion date for old chats, and stick to it.

And the knee surgery? Health details are one of the special categories in Article 9. Using them is forbidden unless an exception applies. You can't stop customers from mentioning such things, but you can avoid asking, avoid storing them in extra places, and delete what you don't need. If health data is a normal part of your work, get advice before you put any AI on it.

### 6. A person for the big decisions

Article 22 gives people the right not to face a decision made only by a machine when it has legal effects or affects them in a similarly serious way.

Telling someone your opening hours isn't that kind of decision. Turning down a loan clearly is. Refusing an insurance claim or closing someone's account may well be. There are exceptions, and they come with duties such as letting the person reach a human and challenge the result.

The simple answer for support: the AI collects the facts, and a person decides on refunds, claims, bans and contracts.

### 7. A way to answer requests

Your customers can ask for a copy of their data, a correction or a deletion. You generally have one month to answer. For difficult cases it can be extended by two more, if you tell the person why within the first month (Article 12).

The question to test is whether you can find it all. A single customer may be in the chat tool, the email inbox, an export on someone's laptop and the AI's logs. Try it with your own name before a customer asks.

### 8. A plan and some paperwork

- **Record of processing (Article 30):** a list of what data you use and why. AI support gets its own line. There's an exemption for some smaller organizations, and it's narrower than many people think.
- **Impact assessment (Article 35):** needed when a use is likely to be high risk, which new technology makes more likely. Your country's authority may publish a list of cases. Even when it isn't required, two pages on "what could go wrong" is time well spent.
- **Breach plan (Article 33):** you generally have 72 hours after becoming aware of a breach to tell the authority, unless it's unlikely to put people at risk. A chatbot that shows one customer another's address can count, so your team should know whom to call.

What's at stake? Article 83 allows fines of up to 20 million euros or 4% of worldwide yearly turnover, whichever is higher, for breaking the core principles. Other duties, such as the processor contract, have a limit of 10 million euros or 2%. Those are maximums, and authorities have to look at how serious the case is.

## What the EU's AI Act Adds

The GDPR is about personal data. The AI Act is a separate law about AI systems, and one part of it matters for every support chatbot.

Since August 2, 2026, [Article 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50) requires AI systems that talk with people to make clear that they're AI, at the latest at the first contact, unless it's obvious. The duty is on the provider, the company that offers the system under its name.

The Commission's [guidelines from November 2026](https://eur-lex.europa.eu/eli/C/2026/6005/oj) name customer support chatbots directly. They suggest a chatbot that says so in its opening message, or a label at the top of an email an AI agent wrote. A sentence in your terms doesn't do it alone.

For you, that means one short line at the start of the chat. "Hi, I'm an AI assistant for Lumen Lamps" is plenty.

## Is It Different in the UK?

A little. The UK has its own version of the GDPR, and most of the ideas above carry over. One change is worth knowing. The [Data (Use and Access) Act 2025](https://www.legislation.gov.uk/ukpga/2025/18/section/80) replaced the UK's rule on automated decisions. Since February 5, 2026, companies have more room to use them, as long as people get information, can have their say, can reach a human and can contest the result. Decisions using sensitive data, such as health information, remain more tightly limited.

If you serve both places, following the EU version for automated decisions is the more careful choice. Transfers from the UK need their own check, since the paperwork differs.

## A Worked Example

Lumen Lamps is an invented shop in Portugal with nine staff. It wants an AI to answer questions about bulbs, delivery and returns. Here's its one-page summary, which you can use as a model:

| Question | Lumen's answer |
|---|---|
| Why do we use the data? | To answer customers' questions |
| Legal reason | Contract for order questions, legitimate interests for general ones |
| What data? | Name, email, order number, message text |
| What do we keep out? | Card and ID numbers, birth dates |
| Who receives it? | Support tool, AI provider, hosting company |
| Outside the EU? | Yes, the US, with standard contractual clauses |
| How long? | 18 months, then deleted |
| What does the AI decide? | Nothing. Refunds and complaints go to staff |
| Who's in charge? | Inês, who also handles data requests |
| Next review | June 2027 |

Writing it took an afternoon. Waiting for the vendor's list of subprocessors took longer. The 18 months is their own choice, based on their warranty questions. The GDPR doesn't give a number, so you need a reason for yours.

## What to Ask an AI Support Vendor

::copy GDPR questions for an AI support vendor
Hi,

We're considering your product for customers in the EU. Could you send us:

1. Your data processing agreement (DPA)
2. Your list of subprocessors, including the AI model provider
3. The countries where our data is stored and processed
4. The safeguard you use for transfers outside the EU
5. Whether you or your AI provider train models on our conversations
6. How we can set deletion periods, and delete or export one customer's data
7. How fast you'd tell us about a data breach
8. Which data the AI can see, and what is hidden from it

Many thanks!
::end

Good vendors have these ready. A slow reply isn't a no, but don't put real customer messages in the tool until you have the first four.

## Is MagpieReply GDPR Compliant?

We make MagpieReply, a support inbox with an AI agent, so let's answer our own question list as plainly as we can.

**What's on our pages today:**

- Your conversations aren't used to train AI models. The AI is Claude, through Anthropic's API.
- Card, bank, ID and passport numbers, emails, phone numbers and IP addresses are masked before the AI reads a message. Names and health details aren't masked.
- Refunds, flagged messages and handoffs always wait for a person.
- You decide how your customers' data is used, and we handle it on your instructions.
- When you close your account, your data is deleted within 30 days.

**What our pages don't give you:** a downloadable DPA, a list of subprocessors, the country our server is in, or the safeguard we use for transfers. We also list no security certifications.

Those are things you need under the GDPR, so please don't take silence for a yes. Write to privacy@magpiereply.com, ask for them, and wait for the answer before you connect customers in the EU. If you need a vendor with everything published and certified today, choose one that has it. And whatever the answer, MagpieReply isn't the place for patient information.

::magpie Read what happens to your data | Our privacy policy is short, and it says who handles what. | /privacy/ | Read the privacy policy

## GDPR Checklist for AI Customer Service

::checklist Before the AI answers your first EU customer
- We've written down our legal reason for each use
- The privacy notice mentions the AI and who runs it
- A signed DPA is on file
- We've read the subprocessor list
- We know where the data goes and which safeguard covers it
- Sensitive data is kept away from the AI
- A person makes the decisions that matter
- We can find, export and delete one person's data
- Old conversations have a deletion date
- The team knows whom to call about a breach
- The chat says it's AI in the first message
::end

## Conclusion

So, is AI customer service GDPR compliant? Yours can be. The law leaves room for a helpful chatbot, and it asks you to know what data you use, why, who touches it and when it goes away.

Start with the email to your vendor, since you'll be waiting on that the longest. While you wait, update the privacy notice. By the time the answers arrive, a good part of the list will be ticked, and the woman in Lyon will have her order, her answer and her privacy.

## FAQ

### Do I need consent to use an AI chatbot under the GDPR?
Often you don't. Contract or legitimate interests can cover answering a support question. Consent may be needed for other uses, such as marketing. Cookies set by a chat widget are a separate question, so ask your adviser about those too.

### Can I use ChatGPT or a similar app to answer EU customers?
Only with an account that comes with a data processing agreement, and after the same checks as any other vendor. Pasting customer emails into a personal account is a bad idea, because you'd have no contract that covers your customers' data.

### Can customers ask me to delete their chatbot conversations?
Yes. They can ask for deletion under Article 17. There are exceptions, for example when another law requires you to keep a record. Answer within a month either way.

### Do I have to tell customers that an AI is answering?
For customers in the EU, the chatbot should say so at the start. Your privacy notice should also explain that an AI is used and who processes the data.

### Is a certified vendor automatically GDPR compliant?
No. A security certificate is a good sign about how the vendor works. It doesn't cover your legal reason, your notice, your settings or your deletion dates.

## Related Posts

- [How to Protect Customer Data When Using AI Support](/blog/how-to-protect-customer-data-when-using-ai-support/)
- [How to Write an AI Policy for Customer Service](/blog/how-to-write-an-ai-policy-for-customer-service/)
- [Prompt Injection in Support Chatbots, Explained](/blog/prompt-injection-in-support-chatbots-explained/)
- [How to Choose an AI Customer Service Agent](/blog/how-to-choose-an-ai-customer-service-agent/)
