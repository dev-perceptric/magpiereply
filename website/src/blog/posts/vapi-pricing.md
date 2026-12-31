---
title: Vapi Pricing in 2027: What You'll Really Pay
desc: Vapi pricing explained: why $0.05 a minute becomes 8 to 13 cents, what each package and add-on costs, three bills worked out, and 11 tools compared.
keyword: vapi pricing
kind: guide
topic: 164
group: Phone and voice
published: 2027-02-04T14:10-05:00
checked: 2026-12-31
---
Five cents a minute is the number people remember about Vapi. It's correct, and it's also about half of what a call costs.

Vapi's own calculator adds the other parts for you. Slide it to 1,000 minutes, and the estimate reads $82 to $129. What the calculator can't tell you is which end of that range you'll land on, or when the packages and add-ons start to matter more than the minutes. That's our job here.

Vapi is a platform developers use to build AI voice agents. We took the prices from its pricing page and billing documentation in December 2026, and we worked from those pages without building an agent. MagpieReply, one of the tools compared at the end, is made by us.

::answer
Vapi charges $0.05 a minute for hosting. With transcription, an AI model and a voice added, its default setup costs about $0.08 to $0.13 a minute.

- **Usage only, $0 a month:** 4 calls at once, one free US number, $5 in credits.
- **Core, $29 a month:** 10 calls at once and a support reply time.
- **Pro, from $999 a month:** 30 calls at once, dedicated Slack channel, uptime promise.
- **Premier:** quote only.
- **Add-ons:** $10 a month for each extra call line, and $2,000 a month for HIPAA.
::end

## What's in One Vapi Minute?

Picture a relay race. The caller speaks, and one runner writes it down. The next decides on an answer, and the third says it. Vapi is the track they run on, and the phone network brings the audience in. Each of the five sends a bill, and Vapi collects them from your prepaid credits.

| Part | In plain words | Default in the calculator | Price a minute |
|---|---|---|---|
| Hosting | Vapi runs the call | Vapi | $0.05 |
| Transcription | Speech becomes text | Deepgram | $0.0095 to $0.0099 |
| AI model | Decides on the reply | OpenAI | $0.0077 to $0.0452 |
| Voice | Text becomes speech | ElevenLabs | $0.0146 to $0.0238 |
| Phone line | Carries the call | Vapi's own line | $0 |
| **Total** | | | **$0.0818 to $0.1289** |

The [pricing page](https://vapi.ai/pricing) gives ranges because each company offers several models. Look at the AI model row: it has the widest spread, and it's the one choice worth testing carefully.

### What other providers cost

You can swap any runner. These are the ranges in Vapi's calculator:

| Part | Provider | Price a minute |
|---|---|---|
| Transcription | AssemblyAI | $0.0052 to $0.0075 |
| Transcription | OpenAI | $0.0118 to $0.0122 |
| AI model | Anthropic | $0.0082 to $0.0366 |
| AI model | Google | $0.0060 to $0.0333 |
| Voice | Vapi | $0.0070 to $0.0193 |
| Voice | Cartesia | $0.0069 to $0.0129 |

Take the cheapest in each row, add hosting, and you get to about $0.068 a minute. We'd see that as a floor. The lowest-priced model may not cope with a caller who changes their mind twice.

### What the phone line costs

Vapi's own numbers and SIP lines are free. SIP is a way to connect an existing phone system over the internet. The free numbers have US area codes and [only take incoming calls](https://docs.vapi.ai/free-telephony.md).

For outgoing calls, you'd bring a carrier. Vapi lists Twilio at $0.008 a minute in and $0.014 out, Vonage at $0.00814 and Telnyx at $0.0055. With Twilio, an outgoing call on the default setup costs $0.096 to $0.143 a minute.

## Vapi Packages and Prices

You always pay for usage. A Success Package is an optional layer that adds support and higher limits, and it doesn't lower the price of a minute.

| | Usage only | Core | Pro | Premier |
|---|---|---|---|---|
| Monthly price | $0 | $29 | 10% of hosting, $999 minimum | Ask sales |
| Calls at once | 4 | 10 | 30 | Custom |
| Vapi phone numbers | 1 | 5 | 10 | Custom |
| Call data kept for | 14 days | 30 days | 180 days | Custom |
| Support reply | No promise | 2 business days | 1 business day | 1 hour for emergencies |
| Uptime promise | None | None | 99% | 99.9% |

### Usage only: $0

Everything you need to build and launch is here, including all the models. The limit you'll feel is four simultaneous calls. When all four are busy, a fifth caller can't get through until one ends. For a small line that's rare. During a power cut, it could happen in seconds.

### Core: $29

For $29 you get six more lines, which would cost $60 as add-ons. You also get call records for a month and a reply from support within two business days. If your agent takes real customer calls, this is money well spent.

Two details on Vapi's own pages disagree. The pricing page says Core has two organizations (separate workspaces), and the [documentation](https://docs.vapi.ai/billing/pricing-and-success-packages.md) says five. The pricing page sends you to sales for Core and Pro, while the documentation says you can buy both in the dashboard. Check inside your account.

### Pro: from $999

Pro is priced at 10% of your hosting fee, with a $999 minimum. Hosting is $0.05 a minute, so you'd need 199,800 minutes a month before the 10% overtakes the minimum. Nearly everyone on Pro will pay $999. You're buying the Slack channel, the faster answers, the uptime promise and control over what each teammate can do.

### Premier

Premier is a custom agreement. It adds a named support team, single sign-on and access to Vapi's EU region. If your data has to stay in Europe, this is the only route, so raise it in your first conversation.

## Vapi Add-Ons

| Add-on | Price a month |
|---|---|
| Extra simultaneous call | $10 a line |
| Extra organization | $20 each |
| HIPAA compliance | $2,000 for each organization |
| Text chat with an agent | $0.005 a turn, plus the model |

**About HIPAA:** this is the US privacy law for health information. Vapi's add-on includes the signed agreement and limits you to approved providers. For a single clinic, $2,000 a month will be the largest line on the bill by a long way. Compare that with a [service built for medical offices](/blog/best-ai-receptionists-for-medical-offices/) first.

## What Will You Pay? Three Examples

The companies are made up. We show the low and high end of Vapi's default setup, before tax.

### Example 1: a pottery studio, 400 minutes

It answers questions about classes on one free Vapi number.

| Item | Low | High |
|---|---|---|
| Hosting, 400 minutes | $20.00 | $20.00 |
| Transcription, model and voice | $12.72 | $31.56 |
| Package | $0 | $0 |
| **Total** | **$32.72** | **$51.56** |

### Example 2: a van rental company, 5,000 minutes

It has Core, two extra lines for Friday afternoons, and a Twilio number for incoming calls.

| Item | Low | High |
|---|---|---|
| Hosting, 5,000 minutes | $250.00 | $250.00 |
| Transcription, model and voice | $159.00 | $394.50 |
| Twilio, incoming | $40.00 | $40.00 |
| Core package | $29.00 | $29.00 |
| Two extra call lines | $20.00 | $20.00 |
| **Total** | **$498.00** | **$733.50** |

The $235.50 between the two columns comes only from the choice of models. It's worth a day of testing.

### Example 3: a debt advice charity's callback service, 40,000 minutes

It calls people back at a time they've picked, up to 40 at once, on Pro.

| Item | Low | High |
|---|---|---|
| Hosting, 40,000 minutes | $2,000 | $2,000 |
| Transcription, model and voice | $1,272 | $3,156 |
| Twilio, outgoing | $560 | $560 |
| Pro package | $999 | $999 |
| Ten extra call lines | $100 | $100 |
| **Total** | **$4,931** | **$6,815** |

On Core, the same traffic would need 30 extra lines at $300, making $329 instead of $1,099 for package and lines. The charity should ask itself whether faster support is worth $770 a month.

## Costs the Calculator Leaves Out

- **A developer's time.** Vapi is made for people who build software. If you hire a freelancer for 20 hours, that may cost more than your first year of minutes.
- **Long prompts.** AI models charge by the amount of text they read. A two-page instruction is read again and again during a call, which pushes you to the high end of the range.
- **Quiet moments.** Vapi's documentation says every minute your assistant runs is billed. A caller hunting for a policy number is on the clock.
- **An empty balance.** Credits are prepaid. If you reach zero with auto-reload off, Vapi freezes new calls.
- **Short memory on the free tier.** Call data is kept for 14 days. If you review quality once a month, half your calls will already be gone.

## How to Pay Less for Vapi

**Test the voice before the model.** Moving from the top ElevenLabs price to the lowest Cartesia one saves about $0.017 a minute. Play both to three customers, and keep the cheaper one if they shrug.

**Use a small model for the first step.** One agent can ask what the caller needs, and pass only complicated cases to a second agent with a stronger model.

**Buy lines one at a time until six.** Six extra lines at $10 cost twice as much as Core, which includes them. In fact, Core is already cheaper from the third line.

**Stay with incoming calls on a free number** if that's all you need. You save the carrier's cost and one more account to manage.

**Read the cost of single calls.** Vapi's documentation describes a cost tab in the call log. Sort out your five most expensive calls each week and listen to what made them long.

## Vapi Pricing Compared With 11 Other Tools

| Tool | Starts at | What you still add | When it fits |
|---|---|---|---|
| Vapi | $0.05 a minute | Transcription, model, voice, sometimes the line | Developers who want to choose each provider |
| Telnyx | $0.05 a minute | Model and phone line | One supplier for the line and the AI |
| LiveKit | $0.01 a minute, free plan | Everything around the agent | Engineers who write their own code |
| Amazon Connect | $0.038 a minute | Phone line | Existing AWS contact centers |
| Twilio Conversation Relay | $0.07 a minute | Your own model and the line | Apps already on Twilio |
| ElevenAgents | $0.08 a minute | Model and phone line | Natural voices with less assembly |
| Retell AI | $0.105 a minute with Tell-1 | Phone line | A no-code builder with clear parts |
| Bland AI | $0.14 a minute | Phone line | One rate with the model included |
| Goodcall | $79 a month | Nothing, for 100 callers | Regulars who ring often |
| Upfirst | $24.95 a month | Nothing, for 30 calls | Booking appointments without building |
| MagpieReply (ours) | $49 a month | Nothing, for 300 credits | A shared inbox where AI also takes calls |
| Synthflow | Quote only | Depends on the contract | Large contact centers |

If you're deciding between the two best-known builders, we've written a closer look at [Vapi vs Retell](/blog/vapi-vs-retell/).

And where do we fit? For the pottery studio, MagpieReply's Starter plan is $49, plus $20 for a pack of 100 credits to cover 400 minutes, so $69. Vapi's $33 to $52 is lower. The studio would need someone to build and maintain the Vapi agent, though. With ours, the owner writes down her answers, connects a number and reads the calls next to her emails. MagpieReply can't sign people up for a class during the call, and Vapi can if you build it.

## Is Vapi Worth the Price?

Yes, if your team writes software and voice is part of your product. The freedom to change a model on Tuesday because a better one came out on Monday is valuable, and you pay close to what the providers charge.

If you run a shop or an office and want the phone looked after, you'd be paying for freedom you won't use. Have a look at [Vapi alternatives for teams without developers](/blog/vapi-alternatives-for-teams-without-developers/).

## Conclusion

Use $0.08 to $0.13 a minute as your planning number for Vapi. Hosting is $0.05 of that, and your choice of AI model decides most of the rest. Add $29 for Core once real customers call, and treat Pro and HIPAA as decisions for a meeting.

To get your own number, spend the $5 in free credits on 40 or so minutes of realistic calls. Open the cost tab, find the average per minute, and multiply by last month's volume. That number will be more useful than any estimate, including the ones on this page. Have fun with it, because hearing your own agent answer for the first time is a small thrill.

## FAQ

### How much does Vapi cost per minute?
Hosting is $0.05. With the default transcription, model and voice, the total is about $0.08 to $0.13. Outgoing calls through Twilio add $0.014.

### Is Vapi free to use?
You can start for free with $5 in credits and one US number. After that, every minute is paid from prepaid credits, with no monthly fee required.

### Can I use my own API keys or phone carrier with Vapi?
You can bring a carrier such as Twilio, Vonage or Telnyx. For your own keys with a model or voice provider, check the documentation for that provider, since it changes who bills you.

### Why is my Vapi bill higher than $0.05 a minute?
That rate is hosting alone. Transcription, the AI model, the voice and sometimes the phone line are added to each minute. Open a call in the log and look at its cost tab to see the split.

### Does Vapi include HIPAA compliance?
It's a paid add-on at $2,000 a month for each organization. MagpieReply, for its part, doesn't list HIPAA support, so patient calls shouldn't go there.

## Related Posts

- [Vapi vs Retell](/blog/vapi-vs-retell/)
- [Vapi Alternatives for Teams Without Developers](/blog/vapi-alternatives-for-teams-without-developers/)
- [Retell AI Pricing](/blog/retell-ai-pricing/)
- [Bland AI Pricing](/blog/bland-ai-pricing/)
- [How to Calculate the Cost of an AI Support Agent](/blog/how-to-calculate-the-cost-of-an-ai-support-agent/)
