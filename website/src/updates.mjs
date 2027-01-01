// What's new, newest first. The page at /changelog/ shows all of it, and the Resources menu shows the first one.
// date is the day the work landed on the main branch. Add only what customers can use today.
export const UPDATES = [
  {
    date: '2026-12-29',
    title: 'Chats that need a person reach one',
    short: 'Hand-offs to your team are more reliable.',
    text: "When Magpie tells a customer that a person will help, the chat now always goes to your team. Your escalation rules also run before the reply limit, so the team and priority you chose still count.",
  },
  {
    date: '2026-12-27',
    title: 'Pictures, memory and your own hours',
    text: 'This was a big day for everyday chats. Pictures, memory and translation start off, so you can turn on the ones that suit your team.',
    items: [
      ['Pictures', 'Magpie can look at up to three pictures in a message, like a screenshot or a damaged parcel.'],
      ['Memory', 'Magpie can remember a few facts about a customer between chats. Health, payment, password and ID details are left out.'],
      ['Translation', "Read a customer's message in your language, and have your reply go out in theirs. If a reply can't be translated, you're asked before it's sent."],
      ['Hours', 'Choose if Magpie answers any time, during business hours or outside them, for each channel.'],
      ['Quiet chats', 'Magpie can check back on a chat that went quiet, then close it if everything was solved or pass it to a person.'],
      ['Sources and AI label', 'Show customers the public pages behind an answer, and a small label that says an AI wrote it.'],
      ['New connections', "Add a Cal.com calendar, so Magpie can share open times, or your status page, so it knows when something's down."],
    ],
  },
  {
    date: '2026-12-26',
    title: 'Set up your agent with one button',
    text: "Type your website address and press Set up my agent. Magpie reads your content, drafts its own setup and asks you about the things it couldn't find. Nothing reaches a customer until you press Go live.",
    items: [
      ['Answers page', 'See what customers ask most, and settle the questions your pages leave open.'],
      ['Refund requests', 'When a customer should get a refund, Magpie asks your team in the inbox, and a person decides.'],
    ],
    link: ['How to get started', '/getting-started/'],
  },
  {
    date: '2026-12-24',
    title: 'A Channels page and a calmer look',
    text: 'Website chat and email now have a step-by-step guide, and all your channels live in one place in the main menu. The whole app got a lighter look too, with clearer empty screens.',
    link: ['See the channels', '/channels/'],
  },
  {
    date: '2026-12-22',
    title: 'Suggest changes from your own AI app',
    text: 'Connect Claude or another AI app to MagpieReply, tell it what changed in your business, and it drafts the update. You can also ask for changes inside MagpieReply. Either way, a person reviews and publishes them.',
    link: ['How the connection works', '/features/mcp/'],
  },
  {
    date: '2026-12-20',
    title: 'See every session and set a spending limit',
    text: "The Sessions page shows what happened in each chat, step by step. The Spend page shows what Magpie's work costs, and lets you set a monthly limit and a limit for one conversation.",
    items: [['More ways to guide Magpie', 'Policies, saved replies and a glossary each have their own page.']],
  },
  {
    date: '2026-12-18',
    title: 'Bring in your Zendesk articles',
    text: 'If your help center is on Zendesk, Magpie can read its public articles and check them for changes every day. That way, you can try MagpieReply before you move anything.',
  },
  {
    date: '2026-12-15',
    title: 'Procedures, escalation rules and question sets',
    text: 'Write the steps for a task in plain words and Magpie follows them in order. Set rules for when a chat goes to a person, then test your setup with questions and the answers you expect.',
    link: ['How procedures work', '/features/procedures/'],
  },
  {
    date: '2026-11-12',
    title: 'Connect Stripe and Linear in one click',
    text: "Magpie can check a customer's charges in Stripe or see if a bug is already known in Linear. These look-ups only read, and the charges are always for the customer in the chat.",
    link: ['See integrations', '/integrations/'],
  },
  {
    date: '2026-11-11',
    title: 'Fact-checked drafts and Auto mode',
    text: "Magpie writes drafts with its sources beside them, and checks each claim against your content. Once a replay test shows it answers like your team, you can switch an inbox to Auto.",
    link: ['Draft and Auto', '/features/draft-and-auto/'],
  },
];
