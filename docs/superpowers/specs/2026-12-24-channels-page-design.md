# Channels page and the Add a channel wizard

People couldn't find where to connect their website chat or email: the setting was called Inboxes and sat inside
Settings. Channels is now its own item in the main menu, for administrators. It's the second of three wizards.

## The page

- **Connected channels:** name, address, a plain status, and Magpie's mode (Off, Draft or Auto), which can be changed
  right there.
- **Add a channel:** website chat and email open the wizard. WhatsApp, Telegram, SMS, LINE and API open the setup forms
  we already have. Channels this server has no app keys for are named in one line, so nobody clicks a dead tile.
- Settings → Inboxes stays, for business hours, collaborators and the other details.

| Status | When |
| --- | --- |
| Connected | It works, as far as we can tell |
| Not on your site yet | A website chat no visitor has loaded |
| Not finished | An email inbox with no way to receive mail |
| Can't send yet | An email inbox that receives mail but has no sending details |
| Sign in again | A Google, Microsoft or Meta sign-in that ran out |

## The wizard

| Kind | Steps |
| --- | --- |
| website | address, install, replies, done |
| email | address, mailbox, replies, done |

- **install** and **replies** are the steps from Set up Magpie. Here, replies also offers Off. It's left out on servers
  without the agent.
- **mailbox** asks where the email lives and fills in the server details. Receiving and sending are checked one after the
  other, so the person sees which one needs fixing.
- **Outlook and Microsoft 365** no longer take a password from other apps, so that choice is closed until the server has a
  Microsoft app. Google uses an app password, or its own sign-in when the server has a Google app.
- **done** waits for the first message and links to it, so people see for themselves where requests arrive.
- The inbox's id is in the address bar, so a refresh or Finish setup opens the right one.

## Decisions

- **Settings that fail are never saved.** The server used to answer with an error and save the wrong mailbox details
  anyway, which made a broken inbox look connected.
- **Magpie stays off until the replies step.** The first fetch brings in about a day of email, so Draft is suggested and
  the mailbox step says so.
- **Certificates are checked** on sending (`peer`), because the mailbox password travels over that connection. The
  settings form still allows other modes.

## Monthly bill

No new service, job or stored data. The done step asks for one inbox's conversations every 5 seconds, only while it is
open. Beta (50 teams): $0 more. Growth (500 teams): $0 more.
