# Set up Magpie wizard

A guided, six-step page that takes a new team from "What's your website?" to a working AI agent, so nobody has to
find five separate settings pages first. This is the first of three wizards. Add a channel and Connect Claude or
ChatGPT come later and reuse the same page frame.

## The screens

One question per screen, with the answer on the left and a live picture on the right. Back is always in the top
left corner, and Escape does the same thing.

| Step | Question | What it saves |
| --- | --- | --- |
| website | What's your website? | A website inbox (reused when one has the same address), the Magpie connection, and the site as content |
| learn | What should Magpie learn from? | Files, a Zendesk or Intercom help center, a typed note |
| voice | How should Magpie sound? | The `basics` section: name, tone, length |
| try | Ask it what your customers ask | Nothing; it uses the same Preview as today |
| install | Put the chat on your website | Nothing; it watches for the first visit |
| replies | Who sends the replies? | Draft or Auto for the website inbox, then publishes `basics` |
| done | {name} is on | Clears the saved place |

## Decisions

- **Same data as the pages we have.** The wizard calls the endpoints the AI Agent pages use, so anything set here can
  be changed there.
- **Magpie stays off until the last step.** A new account is connected by saving its inbox as `off`. An inbox that is
  already on Draft or Auto is left alone.
- **Auto shows its lock.** The agent refuses Auto until a replay test of at least 10 replies passes at 90%. The wizard
  reads that from `summary` and shows the reason under the Auto card.
- **"Seen on your site" uses what we already store.** Loading the chat on a page makes a `contact_inboxes` row for a new
  visitor. `GET ai_agent/setup` gains `widget_seen`, the website inboxes with at least one. No migration.
- **Publishing only the wizard's own change.** Publish sends every unpublished section live. If anything besides
  `basics` is waiting, the wizard leaves publishing to the person and says so on the last screen.
- **The place is kept in the browser**, per account. On another device the wizard opens at the first question with the
  saved answers filled in.
- **After sign-up**, Continue opens the wizard, at the second step when the website is already there. Skip still goes to
  the inbox, and installs without the agent never see the wizard.

## Drawings

Hairline (MIT) is copied from `website/assets/figures`, with only the four figures this wizard uses. The colors come
from our tokens. Drawings are decoration, so screen readers skip them, and they hold still under reduced motion.

## Monthly bill

No new service, job or stored data. Reading a site and trying Magpie already count toward each team's AI cap. The
install step asks for `setup` every 5 seconds only while it is open.

- Beta (50 teams): $0 more.
- Growth (500 teams): $0 more.
