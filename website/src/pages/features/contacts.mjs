import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']];

const setUser = F.fit(V.terminal(
  [
    '<span class="c">// after your user signs in</span>',
    'window.$chatwoot.setUser(user.id, {',
    '  email: <span class="g">"maya@brightline.example"</span>,',
    '  name: <span class="g">"Maya Alvarez"</span>,',
    '  identifier_hash: hash, <span class="c">// from your server</span>',
    '});',
  ].join('\n'),
  'app.js',
).replace('class="term"', 'class="term" style="font-size:12.5px"'));

export default {
  path: '/features/contacts/',
  title: 'Contacts and companies',
  description: 'A profile for every customer and company, with past conversations, custom fields, notes, merging, CSV import and signed identity checks for known visitors.',
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Product'], ['Platform'], ['Contacts']],
      state: 'live',
      title: 'Customer profiles <em>beside every conversation</em>',
      lead: 'Everyone who writes in gets a profile with their past conversations. Add custom fields, group them by company, and link signed-in users safely.',
      ctas: CTAS,
      note: ['Custom fields', 'Every channel', 'CSV import'],
      visual: stage({ tone: 'feathers', content: `<div style="width:100%;max-width:980px">${F.contactsApp()}</div>`, pad: 48 }),
    }),
    split({
      id: 'profiles',
      title: 'See every past conversation <em>with a customer</em>',
      lead: "Open a contact to see every conversation they've had on every channel, plus notes from your team.",
      ticks: [
        '<b>Past conversations</b> across channels',
        '<b>Private notes</b> about the customer',
        '<b>Labels</b> like VIP or Beta',
        '<b>Custom fields</b> like plan or region',
      ],
      visual: stage({ tone: 'mint', content: pair(F.customFields(), F.contactNote()) }),
    }),
    split({
      flip: true,
      id: 'companies',
      title: 'Group people <em>by company</em>',
      lead: 'See everyone from the same account together, with every conversation their team has had with you.',
      ticks: [
        '<b>A company page</b> for each account',
        '<b>Everyone who works there</b>',
        '<b>Their conversations</b> together',
        '<b>Their details</b> in one place',
      ],
      visual: stage({ content: pair(F.company(), F.companyConversations()) }),
    }),
    split({
      id: 'known',
      title: 'Recognize customers <em>who are signed in</em>',
      lead: "Pass the signed-in user's name and email to the chat widget with a signed identity check, so chats link to the right contact and nobody can pretend to be them.",
      ticks: [
        "<b>A signed check</b> so the identity can't be faked",
        '<b>Chats link</b> to the right contact',
        '<b>Magpie can look up their records</b>, only theirs',
        "<b>Visitors who aren't signed in</b> can prove it with an email code",
      ],
      visual: stage({ tone: 'feathers', content: pair(setUser, F.identityCheck()) }),
    }),
    bento({
      id: 'lists',
      title: 'Search, merge <em>and import contacts</em>',
      lead: 'Filter contacts by any field and save the filter. Merge duplicates, import from a CSV file, and export when you need to.',
      cards: [
        { span: 2, title: 'Saved filters', text: 'Filter by any field, like plan, region or label, and save the view for the team.', visual: stage({ content: F.savedFilter(), pad: 20 }) },
        { span: 2, title: 'Merge duplicates', text: 'The same person wrote on email and WhatsApp? Merge them and keep both histories.', visual: stage({ tone: 'mint', content: F.mergeContacts(), pad: 20 }) },
        { span: 2, title: 'Import from CSV', text: 'Bring your contacts over from a CSV file, or create them through the API.', visual: stage({ content: F.csvImport(), pad: 20 }) },
      ],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/reports/', icon: 'chart', title: 'Reports', text: 'Reply times, volume and satisfaction.' },
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules, macros and saved replies.' },
        { href: '/features/campaigns/', icon: 'megaphone', title: 'Campaigns', text: 'Start the conversation first.' },
      ],
    }),
    faq({
      title: 'Questions about <em>contacts</em>',
      items: [
        ['Can we bring our contacts over?', 'Yes. Import them from a CSV file, or create them through the API.'],
        ['Why use the identity check?', 'It proves the visitor is the signed-in user, so Magpie can safely look up their account and nobody can pretend to be them.'],
        ['Can we add our own fields?', 'Yes. Add custom fields for contacts and companies, like plan, region or account manager.'],
      ],
    }),
    cta({
      title: 'Bring your contacts <em>into MagpieReply</em>',
      lead: 'Every conversation, on every channel, on one profile. Contacts come with the inbox on every plan.',
      ctas: [['Get started', LINKS.SIGNUP], ['Book a demo', LINKS.CONTACT, 'link']],
    }),
  ],
};
