---
title: Bland AI Pricing in 2027: What You'll Really Pay
desc: Bland AI pricing explained: the all-in minute rate, platform fee, transfers, daily call caps, three bills worked out, and 11 other voice tools compared.
keyword: bland ai pricing
kind: guide
topic: 162
group: Phone and voice
published: 2027-02-02T14:10-05:00
checked: 2026-12-31
---
You've got a phone line to automate and two questions for Bland AI. Can we afford it? And which plan? The first one has a short answer: 14 cents a minute, or 12 if you also pay $299 a month. The second is more interesting, because the plan you need usually depends on how many calls you get in a day, and hardly at all on the price of a minute.

Bland AI makes software that phones people and answers calls with an AI voice. It runs its own language model, speech recognition and voices, so you get one rate for all three.

We read Bland's pricing page and billing documentation in December 2026. The two use different plan names, and we'll show you where they disagree. We haven't tested the product. You'll also see MagpieReply in the comparison, which is ours.

::answer
Bland AI costs $0.14 a minute with no monthly fee, or $0.12 a minute plus $299 a month. The phone line is billed on top.

- **Start, $0:** $0.14 a minute, up to 100 calls a day and 10 at once.
- **Build, $299 a month:** $0.12 a minute, up to 2,000 calls a day and 50 at once.
- **Enterprise:** quote only. Healthcare agreements and single sign-on are here.
- **Transfers to a person:** $0.05 or $0.04 a minute, or free with your own Twilio line.
- **To try it:** two credits (worth $2) and an incoming number, no card needed.
::end

## How Does Bland AI Pricing Work?

An AI phone call needs several pieces working together. With Bland, most of them share one price.

| Part of the call | What it does | In Bland's rate? |
|---|---|---|
| Transcription | Turns the caller's speech into text | Yes |
| AI model | Decides what to say | Yes |
| Voice | Says it out loud | Yes |
| Platform | Runs the call and your instructions | Yes, plus $299 on Build |
| Phone line | Connects to the phone network | No, billed at carrier cost |
| Transfer time | Keeps the line open after a person takes over | No, $0.04 or $0.05 a minute |

The attraction is that there's nothing to choose and little to forecast. The trade-off is that you can't make a simple call cheaper by picking a smaller model, as you can with [Retell AI](/blog/retell-ai-pricing/) or [Vapi](/blog/vapi-pricing/).

### What does the phone line cost?

Bland's [pricing page](https://www.bland.ai/pricing) says phone charges are passed through at cost, whether you use Bland's line or your own. It doesn't print a rate. As a guide, [Twilio](https://www.twilio.com/en-us/voice/pricing/us) charges $0.0085 a minute for incoming US calls to a local number and $0.014 for outgoing ones, so we use those in our examples.

With them, a real minute costs about **$0.149 for incoming calls on Start** and **$0.129 on Build**, before the platform fee.

## Bland AI Plans and Prices

| | Start | Build | Enterprise |
|---|---|---|---|
| Monthly fee | $0 | $299 | Ask sales |
| Talk time | $0.14 a minute | $0.12 a minute | Custom |
| Transfer time | $0.05 a minute | $0.04 a minute | Custom |
| Calls a day | 100 | 2,000 | Unlimited |
| Calls an hour | 100 | 1,000 | Unlimited |
| Calls at once | 10 | 50 | Custom |
| Knowledge bases | 10 | 50 | Unlimited |
| Cloned voices | 1 | 5 | Unlimited |

### The names don't match everywhere

Bland's [billing documentation](https://docs.bland.ai/platform/billing.md) calls the $299 plan **Pro** and says it used to be named Build. It also lists a **Max** plan at $499 a month, with $0.11 a minute, $0.03 for transfers, 5,000 calls a day and 100 at once. Max isn't on the public pricing page we saw. If your volume is high, ask whether you can still buy it.

### Start: $0 a month

Start is made for trying things and for small lines. You get the tools for building and testing calls. Support covers account and billing questions, so you'll be reading the documentation for the rest.

The daily cap is the part to watch. At 100 calls a day, a radio ad or a snow day could fill it by lunch. Bland says calls over the cap are rejected, so those people won't reach your agent.

### Build: $299 a month

You pay $299 to save two cents a minute, so the discount alone covers the fee at 14,950 minutes a month. Most companies will upgrade earlier than that, for the higher call limits.

One thing to ask before you pay: the plan table marks live and warm transfers for Enterprise only, while the same page gives a transfer price for Start and Build. If passing calls to a person matters to you, test it on Start first.

### Enterprise

Enterprise gives you a custom rate, your own servers run by Bland, single sign-on and help from its engineers. It's also where Bland places the BAA, the agreement US healthcare companies need under the privacy law HIPAA. If you handle patient information, neither self-serve plan is suitable.

### Agent Phone Plan: $19.99

This one is easy to confuse with the others. The [Agent Phone Plan](https://docs.bland.ai/platform/agent-phone-plan.md) costs $9.99 for the first month, then $19.99, or $150 for a year. It gives one AI agent a US number with unlimited minutes and texts to the US and Canada.

"Unlimited" has limits here: one call at a time, 20 an hour and 50 a day. While one caller is on the line, the next hears a busy message. It's meant for a single software assistant that makes the odd call. For a business line that rings twice at once, it's a poor fit.

## Other Bland AI Charges

| Item | Price |
|---|---|
| Phone number | One included on Start, valued at $15 a month |
| Outgoing call attempt on Bland's line | $0.015 minimum, also if it fails |
| Text message, in or out | $0.02 |
| Website chat reply from the agent | $0.01 |
| Test conversation in text | $0.01 a turn |
| Norm, the AI that helps you build | By use, depending on the request |

Each further number you buy is its own monthly subscription. If the payment fails, Bland releases the number and somebody else can claim it. Keep a second card on file if that number is on your vans.

## What Will You Pay? Three Examples

All three are invented, with US calls and no tax. Phone costs use the Twilio rates above as an estimate.

### Example 1: a locksmith, 500 minutes

The AI takes 250 short calls. It passes 60 urgent ones to the locksmith, who talks for three minutes each time.

| Item | The math | Per month |
|---|---|---|
| Talk time on Start | 500 × $0.14 | $70.00 |
| Transfer time | 180 × $0.05 | $9.00 |
| Phone line, estimated | 680 × $0.0085 | $5.78 |
| **Total** | | **$84.78** |

### Example 2: a chain of tire shops, 7,500 minutes

There are 2,500 calls a month, all on working days. That's about 114 a day, so the chain is over Start's cap of 100.

| Item | The math | Per month |
|---|---|---|
| Build plan | 1 × $299 | $299.00 |
| Talk time | 7,500 × $0.12 | $900.00 |
| Transfer time | 2,000 × $0.04 | $80.00 |
| Phone line, estimated | 9,500 × $0.0085 | $80.75 |
| **Total** | | **$1,359.75** |

If the cap didn't exist, Start would cost $1,230.75. So this company pays $129 more for room to grow, which is fair when the alternative is turned-away callers.

### Example 3: a survey company, 30,000 minutes

It makes outgoing calls through its own Twilio account. Here are the documented Max prices beside Build, in case you can get them.

| | Build | Max, if offered |
|---|---|---|
| Monthly fee | $299 | $499 |
| 30,000 minutes of talk time | $3,600 | $3,300 |
| Twilio, outgoing | $420 | $420 |
| **Total** | **$4,319** | **$4,219** |

Max only saves $100 at this size. The two plans cost the same at 20,000 minutes. Anyone making outgoing calls in the US must also follow the rules on consent and calling times, so speak with a lawyer before a campaign.

## Costs That Are Easy to Miss

- **The meter keeps running after a transfer.** You've paid for the AI's part of the call, and then the transfer rate runs for as long as your colleague talks. A 20-minute support chat adds $1 on Start.
- **Warm transfers need a second agent.** When the AI briefs your colleague before connecting the caller, that briefing call is billed at the talk rate as well.
- **Voicemail counts as talk time.** If your agent leaves a 40-second message on 1,000 machines, that's about 667 minutes, or $93 on Start.
- **Old reviews show old prices.** Until December 2025 every plan paid $0.09 a minute. If an article promises nine cents, it's out of date.
- **Calling abroad has conditions.** New accounts can call five countries. Others open up after your first purchase, with slower limits for the first 30 days.

## How to Pay Less for Bland AI

**Connect your own Twilio account.** Bland's transfer fee disappears when you do. The tire chain would save $80 a month, and would pay Twilio directly for the line.

**Divide your calls by working days before choosing a plan.** You may average 60 calls a day and still get 130 on Mondays. Look at the busiest day in the last three months.

**Move easy questions off the phone.** A chat reply is a cent and a call minute is 14. If half your callers want the price of a tire, put the prices where Google can find them.

**Shorten the opening.** An 18-second greeting on 2,500 calls uses 750 minutes, worth $90 on Build. Say your name, say it's an AI, and ask what's wrong.

**Bring your volume to the sales call.** Bland says enterprise pricing is set by volume. With 20,000 minutes or more, you have something to negotiate with.

## Bland AI Pricing Compared With 11 Other Tools

| Tool | Starts at | What's in that price | When it fits |
|---|---|---|---|
| Bland AI | $0.14 a minute | Model, transcription and voice | Outgoing and incoming calls at one rate |
| Aircall AI Voice Agents | $0.29 a minute, $99 minimum | All of that and the call itself | A phone system for people comes with it |
| Retell AI | $0.105 a minute with Tell-1 | Engine, model and voice | Lower cost, with more choices to make |
| Vapi | $0.05 a minute | Hosting. Other parts are added | Developers who want full control |
| ElevenAgents | $0.08 a minute | Voice and transcription | Expressive voices in many languages |
| Telnyx | $0.05 a minute | Engine, voice and transcription | 500 calls at once without a fee |
| Twilio Conversation Relay | $0.07 a minute | Speech in and out | Your own AI model on Twilio |
| Amazon Connect | $0.038 a minute | AI contact center, without the line | Companies with AWS skills |
| Dialzara | $29 a month | 60 minutes, ready to use | A tiny business with few calls |
| Rosie | $49 a month | 250 minutes, ready to use | Local services with short calls |
| MagpieReply (ours) | $49 a month | 300 credits, 1 per call minute | Calls, chats and emails handled together |
| Thoughtly | Quote only | Voice, texts and email | Sales teams chasing new leads |

Let's be specific about ours, using the locksmith. His 500 minutes on MagpieReply's Starter plan would cost $49 + $40 for 200 extra credits, so $89 before any time after a transfer, compared with about $85 at Bland. We round each call up to a full minute, and his short calls would push our price higher. Bland is the better choice for him if he enjoys building. Ours makes sense if his customers also write by WhatsApp and email and he wants everything in one inbox. It takes messages and transfers calls, but it can't book jobs.

At thousands of outgoing calls, MagpieReply isn't the tool. That's Bland's home ground.

## Is Bland AI Worth the Price?

Bland suits a company with someone technical, steady volume and a wish for a simple formula: minutes times one number. Finance teams tend to like that. The included model also saves you from testing twenty of them.

You may be happier elsewhere if your calls are very simple, since Retell with a small model can cost less. The same goes if nobody on your team wants to build call flows. We've gathered [Bland AI alternatives for small businesses](/blog/bland-ai-alternatives-for-small-businesses/) for that case.

## Conclusion

Count on roughly $0.15 a minute for incoming calls on Start, and $0.13 plus $299 a month on Build. Your busiest day decides between them: up to 100 calls, Start will do, and above that you need Build.

As a next step, find that busiest day in your call log. Then sign up for Start without a card and call your own agent with a real question from a real customer. Two credits give you around 14 minutes, enough to hear if this voice should be speaking for you. Trust your ears on that one.

## FAQ

### How much does Bland AI cost per minute?
$0.14 on Start and $0.12 on Build, which has a $299 monthly fee. Phone carrier charges come on top, and time after a transfer is $0.05 or $0.04 a minute.

### Does Bland AI have a free plan?
Start has no monthly fee, and you pay for the minutes. New accounts get two credits and an incoming number without entering a card. One credit equals one dollar.

### Is Bland AI cheaper than Retell AI or Vapi?
It depends on the parts you'd choose there. Retell with its own model is $0.105 a minute before the phone line, which is less than Bland's $0.14. With a large model, Retell or Vapi can cost more.

### Is Bland AI HIPAA compliant?
Bland says it is, with a signed BAA. Its plan table puts the BAA on Enterprise only, so a clinic would need a custom contract. MagpieReply doesn't list HIPAA support and shouldn't be used for patient information.

### What happens if I go over the daily limit?
Bland's documentation says calls are rejected instead of being charged extra. Set up a backup, such as forwarding to voicemail, so callers aren't left with nothing.

## Related Posts

- [Bland AI Alternatives for Small Businesses](/blog/bland-ai-alternatives-for-small-businesses/)
- [Retell AI Pricing](/blog/retell-ai-pricing/)
- [Vapi Pricing](/blog/vapi-pricing/)
- [What a Minute With an AI Voice Agent Really Costs](/blog/ai-voice-agent-pricing-what-a-minute-really-costs/)
- [IVR vs AI Voice Agent: What Callers Notice](/blog/ivr-vs-ai-voice-agent-what-callers-notice/)
