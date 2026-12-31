---
title: Retell AI Pricing in 2027: What You'll Really Pay
desc: Retell AI pricing explained part by part: voice engine, AI model, voice, phone line and extras, with three monthly bills worked out and 11 tools compared.
keyword: retell ai pricing
kind: guide
topic: 156
group: Phone and voice
published: 2027-01-27T14:10-05:00
checked: 2026-12-31
---
Think of a taxi meter with four little dials on it. One runs for the car, one for the driver, one for the fuel and one for the road. That's how Retell AI charges for a phone call, and once you can read the dials, you can predict your bill to within a few dollars.

Retell AI is a platform for building AI agents that talk on the phone. It has no monthly subscription. You pay for each minute, and the price of that minute depends on the parts you pick.

Below you'll find what each part does, what it costs, and three full bills. The prices come from Retell's pricing page and documentation, read in December 2026. We didn't build an agent for this article. MagpieReply is our own product and shows up in the comparison at the end.

::answer
Retell AI costs $0.07 to $0.44 a minute by its own estimate. A sensible starting setup is about $0.12 a minute with a Retell phone line, or $0.105 with your own.

- **Voice engine:** $0.055 a minute, always.
- **AI model:** $0.035 for Retell's own Tell-1. Others run from under a cent to $0.64.
- **Voice:** $0.015 for most, up to $0.10 for some ElevenLabs voices.
- **Phone line:** $0.015 a minute for US calls, plus $2 a month for a number.
- **Free to start:** $10 in credits, with no monthly minimum.
::end

## What Are You Paying For in One Minute?

During a call, four things happen over and over. The software listens, decides what to say, says it, and keeps the line open. Each has a price.

| Part | What it does | Price a minute |
|---|---|---|
| Voice engine | Turns speech into text, knows when the caller has finished, connects everything | $0.055 |
| AI model | Reads the words and decides on the answer | $0.0016 to $0.64 |
| Voice | Reads the answer out loud | $0.015 to $0.10 |
| Phone line | Carries the call | $0.015, or $0 with your own carrier |

**Transcription**, the step that turns speech into text, has no line of its own. Retell includes it in the voice engine fee. That's worth knowing when you compare it with a platform that bills transcription separately.

### The AI model moves the price most

Retell lists dozens of models. Here are a few, with the total you'd get using a $0.015 voice and a Retell US phone line:

| Model | Model price | Total a minute |
|---|---|---|
| GPT 5 mini | $0.008 | $0.093 |
| Tell-1, Retell's own | $0.035 | $0.12 |
| GPT 6.1 Sol | $0.064 | $0.149 |
| Claude 5.5 Opus | $0.128 | $0.213 |
| GPT 6 Astra | $0.320 | $0.405 |

Bigger models can handle trickier conversations. For opening hours and booking questions, a cheaper one may do just as well. Try your ten most common calls on two models before you pay for the larger one.

Some OpenAI models also have a "fast tier", which replies sooner and usually costs twice as much. If you pick the most expensive options in every row, you can go above Retell's $0.44 figure, so read the total before you publish an agent.

### Voices: $0.015 or more

Retell's own voices cost $0.015 a minute, and so do Cartesia, OpenAI, Minimax, Fish and Inworld. ElevenLabs starts at $0.04 and reaches $0.10. On 10,000 minutes, moving from $0.015 to $0.04 adds $250 a month. Let a few customers hear both and see if anyone notices.

## Extra Charges on the Retell Price List

[Retell's price list](https://www.retellai.com/pricing) is long. These are the ones a normal business is likely to meet:

| Extra | Price |
|---|---|
| Using a knowledge base (your own articles) | $0.005 a minute |
| Storing knowledge bases | First 10 free, then $8 a month each |
| Noise reduction | $0.005 a minute |
| Safety guardrails | $0.005 a minute |
| Removing personal data | $0.01 a minute |
| Local phone number | $2 a month |
| Toll-free number | $5 a month, and $0.06 a minute |
| Calls at the same time | First 20 free, then $8 a month each |
| Batch calls | $0.005 for each number dialed |
| Your name shown on outgoing calls | $0.10 a call |
| Call analysis afterward | Free on light models, otherwise the model's chat rate per call |
| AI quality checks | $0.10 a minute, after $10 in credits |
| Text messages | $0.01 each, plus $20 a month for Retell SMS |

A toll-free line deserves a second look. At $0.06 a minute instead of $0.015, it raises our $0.12 example to $0.165.

### Enterprise

Enterprise has a custom price, with volume discounts, single sign-on, 24/7 support and higher limits on simultaneous calls. Retell suggests talking to sales above 25,000 calls a month. Ask for the price of each part, since a single blended rate makes it hard to see what a different model would save.

## What Will You Pay? Three Examples

These businesses are made up. Amounts are before tax and use the public rates.

### Example 1: a bike repair shop, 300 minutes

The agent takes 150 after-hours calls of two minutes each. It uses Tell-1, a Retell voice, a Retell line and the shop's own help articles.

| Item | The math | Per month |
|---|---|---|
| Voice engine | 300 × $0.055 | $16.50 |
| Tell-1 model | 300 × $0.035 | $10.50 |
| Voice | 300 × $0.015 | $4.50 |
| Phone line | 300 × $0.015 | $4.50 |
| Knowledge base | 300 × $0.005 | $1.50 |
| Phone number | 1 × $2 | $2.00 |
| **Total** | | **$39.50** |

That's cheap. The bigger cost is the owner's time to set it up and keep it right.

### Example 2: an event ticket office, 4,500 minutes

It gets 1,500 calls of three minutes. The office chose GPT 6.1 Sol, and 300 callers are passed to a person for another four minutes. Every call is analyzed with GPT 5.6 Terra, Retell's default for that job, at $0.0208.

| Item | The math | Per month |
|---|---|---|
| Voice engine | 4,500 × $0.055 | $247.50 |
| GPT 6.1 Sol model | 4,500 × $0.064 | $288.00 |
| Voice | 4,500 × $0.015 | $67.50 |
| Phone line | 4,500 × $0.015 | $67.50 |
| Knowledge base | 4,500 × $0.005 | $22.50 |
| Line after transfers | 1,200 × $0.015 | $18.00 |
| Call analysis | 1,500 × $0.0208 | $31.20 |
| Two phone numbers | 2 × $2 | $4.00 |
| **Total** | | **$746.20** |

With Tell-1 as the model, the bill would fall by $130.50 to $615.70.

### Example 3: a parcel company, 30,000 minutes

It brings its own Twilio phone line, removes personal data from transcripts, and needs up to 35 calls at once in the morning. The team checks the quality of 1,000 minutes a month, with 100 of those covered by the free credits.

| Item | The math | Per month |
|---|---|---|
| Engine, Tell-1 and voice | 30,000 × $0.105 | $3,150 |
| Knowledge base | 30,000 × $0.005 | $150 |
| Removing personal data | 30,000 × $0.01 | $300 |
| Twilio, incoming calls | 30,000 × $0.0085 | $255 |
| Extra simultaneous calls | 15 × $8 | $120 |
| AI quality checks | 900 × $0.10 | $90 |
| **Total** | | **$4,065** |

That works out at about $0.136 a minute. The Twilio part is billed by Twilio, at the US incoming rate on [its price page](https://www.twilio.com/en-us/voice/pricing/us).

## Hidden Costs to Know About

Retell explains these openly in its [billing documentation](https://docs.retellai.com/accounts/billing-exceptions.md). They're easy to miss if you only read the calculator.

- **Long instructions cost more.** Once your prompt, articles and call history pass 4,000 tokens, Retell scales the billed time up. A token is a small piece of text, about three-quarters of a word. At 4,800 tokens, a 60-second call is billed as 72 seconds.
- **Silence is billed.** The software keeps listening while the caller looks for an order number, so the meter runs.
- **The line keeps running after a transfer.** The AI fee stops once your colleague takes over. The $0.015 phone charge continues until everyone hangs up.
- **Busy moments can carry a surcharge.** An optional setting lets you go over your limit of simultaneous calls, for $0.10 a minute on those calls. Without it, callers wait about 40 seconds and then go to your backup number, if you've set one.
- **Credits run out.** You pay in advance. At zero, calls stop until you add money. Credits don't expire, and they aren't refundable.
- **Testing isn't free.** A test call from your browser costs the same as a real one, minus the phone line. If you let an AI caller test your agent, both sides are billed.

## How to Pay Less for Retell AI

**Trim the instructions.** Move details your agent rarely needs into a knowledge base, and delete rules that repeat each other. You stay below 4,000 tokens, and the agent has less to get confused by.

**Begin with the cheap model.** Swap in a larger one only for the calls where it makes a visible difference. Retell's simulated tests help you compare them side by side.

**Bring your own phone line at volume.** With Twilio at $0.0085 for incoming US calls, you'd save $0.0065 a minute. At 1,000 minutes that's $6.50 and hardly worth the bother. At 30,000, it's $195 every month.

**End calls politely and promptly.** A goodbye that drags on for 15 seconds adds 250 minutes over 1,000 calls. Teach your agent to wrap up when the caller says thanks.

**Set a spending limit.** Retell can cap a workspace's monthly spend and email you at 80%. Pick a limit with some room, because calls pause when you reach it.

## Retell AI Pricing Compared With 11 Other Tools

| Tool | Starts at | What that price covers | When it fits |
|---|---|---|---|
| Retell AI | About $0.105 a minute with Tell-1 | Engine, model and voice | Builders who want choice and clear parts |
| Vapi | $0.05 a minute | Hosting only. Model, voice and transcription are extra | Developers who want to swap every part |
| Bland AI | $0.14 a minute | Model, voice and transcription | One rate without choosing models |
| ElevenAgents | $0.08 a minute | Voice and transcription. Model and phone are extra | Projects where the voice matters most |
| Telnyx | $0.05 a minute | Engine, voice and transcription. Model and phone are extra | Teams that want the carrier and AI together |
| LiveKit | $0.01 a minute, free plan | Running the agent. All else is extra | Engineers writing their own agent |
| Twilio Conversation Relay | $0.07 a minute | Speech in and out. You bring the model | Companies already building on Twilio |
| Amazon Connect | $0.038 a minute | Contact center with AI. Phone is extra | Large service teams on AWS |
| Aircall AI Voice Agents | $0.29 a minute, $99 minimum | Everything, including the call | Teams that use Aircall's phone system |
| Upfirst | $24.95 a month | 30 calls | Small firms that want booking, ready to use |
| MagpieReply (ours) | $49 a month | 300 credits, 1 per call minute | Small teams that want calls next to chats and email |
| Synthflow | Quote only | A yearly agreement | Contact centers with help from the vendor |

The table mixes two kinds of product, on purpose. Platforms like Retell give you parts and let you build. Upfirst and MagpieReply are finished services that you switch on.

For the bike shop, Retell would cost $39.50 and MagpieReply's Starter $49. The $9.50 buys a shared inbox, chat and email in the same place, and no agent to assemble. Retell can book appointments and we can't. MagpieReply also rounds each call up to the next full minute, while Retell counts seconds. At the parcel company's volume, Retell is far cheaper than we'd be, and we'd happily tell them so.

## Is Retell AI Worth the Price?

It's strong value if someone on your team enjoys building things and will own the agent after launch. You can see each cost, change one part at a time, and leave without a contract.

It's a weaker choice for an owner who wants the phone answered by Friday and has nobody technical nearby. There's a no-code builder and there are partners you can hire, though that's a cost to add. Our list of [Retell AI alternatives for teams without developers](/blog/retell-ai-alternatives-for-teams-without-developers/) was made for that situation.

## Conclusion

Plan on $0.12 a minute for Retell AI with its own model, voice and US phone line. Add half a cent for a knowledge base. Then watch the three things that push it up: a bigger model, a long prompt and calls that linger after they're finished.

Next, take one month of call minutes from your phone bill and multiply by $0.125. If the answer looks good, use the $10 in free credits to run about 80 minutes of test calls. You'll have your real rate by the end of the afternoon, and that's a lovely way to make a decision.

## FAQ

### How much does Retell AI cost per minute?
Retell's page says $0.07 to $0.44. With its Tell-1 model, a standard voice and a Retell US line, it's $0.12. With your own phone carrier, it's $0.105 plus what the carrier charges.

### Is Retell AI free?
There's no free plan for ongoing use. New accounts get $10 in credits, and there's no subscription or minimum after that.

### Does Retell AI charge for failed calls and voicemail?
Calls that never connect aren't billed. If the call reaches voicemail, you pay for the time your agent is active on the line.

### Does Retell AI round up minutes?
No. It tracks each call to the nearest second and bills the monthly total. One exception is a call under 10 seconds with a dynamic opening message, which counts as 10 seconds.

### Can a medical office use Retell AI?
Retell says it's HIPAA compliant, HIPAA being the US health privacy law. Ask for the signed agreement and confirm that your chosen model and voice are covered. MagpieReply doesn't list HIPAA support, so keep patient information out of it.

## Related Posts

- [Vapi vs Retell](/blog/vapi-vs-retell/)
- [Retell AI Alternatives for Teams Without Developers](/blog/retell-ai-alternatives-for-teams-without-developers/)
- [Vapi Pricing](/blog/vapi-pricing/)
- [Bland AI Pricing](/blog/bland-ai-pricing/)
- [Best AI Voice Agents for Customer Service](/blog/best-ai-voice-agents-for-customer-service/)
