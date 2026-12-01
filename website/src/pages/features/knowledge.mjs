import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, split, stage, stateTag, stats } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const studentDraft = V.draft({
  text: 'Yes, 20% off any plan with a school email. You can apply it from Settings, Billing.',
  sources: [{ icon: 'book', name: 'Discounts and offers' }],
  actions: false,
});

export default {
  path: '/features/knowledge/',
  title: 'Knowledge',
  description: 'Magpie learns from your help center, websites and files, keeps up as they change, and answers with the article it used.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['Knowledge']],
      eyebrow: `Knowledge ${stateTag('beta')}`,
      title: "Answers from what you've <em>already written.</em>",
      lead: 'Point Magpie at your help center, websites and files. It reads them in minutes, keeps up as they change, and answers with the article it used.',
      note: ['Help center', 'Websites', 'Files'],
      visual: stage({
        variant: 'blue',
        content: pair(
          V.widget({ title: 'Ledgerly', messages: [['in', 'Do you have a student discount?'], ['out', 'Yes, 20% off any plan with a school email. Apply from Settings, Billing.']] }),
          V.sources([{ icon: 'book', name: 'Discounts and offers', sub: 'Help center', tag: 'Article' }]),
        ),
      }),
    }),
    stats({
      items: [
        ['15 min', 'between help center reads'],
        ['5 sites', 'of up to 50 pages each, read daily'],
        ['50 files', 'of up to 20 MB each'],
        ['Best 4', 'passages kept for each answer'],
      ],
    }),
    split({
      id: 'help-center',
      eyebrow: '01 / Help center',
      title: 'Your published articles, <em>always current</em>',
      lead: 'Magpie reads every published article in your MagpieReply help center and reads them again every 15 minutes. Drafts stay private.',
      ticks: [
        '<b>Only published articles</b>, never drafts',
        '<b>Changed articles</b> are read again on their own',
        '<b>Every language</b> you publish in',
        '<b>Each reply names</b> the articles behind it',
      ],
      link: ['See the help center', '/help-center/'],
      visual: stage({ variant: 'warm', content: pair(F.helpCenterSync(), F.fit(V.article())) }),
    }),
    bento({
      id: 'websites',
      eyebrow: '02 / Websites and files',
      title: 'Your docs site, store pages and <em>policies</em>',
      lead: 'Add the websites and documents your team already uses. Magpie reads them and answers from them, like any article.',
      cards: [
        {
          span: 3,
          title: 'Websites, read for you',
          text: 'Add a docs site, store pages or an FAQ. Magpie reads up to 50 pages of each, up to 5 websites, and reads them again every day so new pages show up in its answers. Handy while you move from another help desk.',
          visual: stage({ content: F.websites(), pad: 24 }),
        },
        {
          span: 3,
          title: 'Policies and price lists, straight from the file',
          text: 'Upload PDF, Word, PowerPoint, Excel, HTML, Markdown or text files up to 20 MB. Magpie pulls out the text, tables included. Replace a file and it reads the new one.',
          visual: stage({ variant: 'warm', content: F.files(), pad: 24 }),
        },
      ],
    }),
    split({
      flip: true,
      id: 'search',
      eyebrow: '03 / Smart search',
      title: 'Finds the right paragraph, <em>not just a keyword</em>',
      lead: 'For every question, Magpie searches by meaning and by keyword at the same time, then keeps only the best matches before it writes.',
      ticks: [
        '<b>Understands questions</b> asked in different words',
        '<b>Exact matches</b> for product names and codes',
        '<b>Only the best few passages</b> go into the answer',
        "<b>No match?</b> Magpie hands off instead of guessing",
      ],
      visual: stage({ variant: 'ink', content: pair(F.knowledgeSearch(), studentDraft) }),
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/fact-check/', icon: 'shield', title: 'Fact check', text: 'Every reply checked against its sources.' },
        { href: '/features/draft-and-auto/', icon: 'bolt', title: 'Draft and Auto', text: 'Your team sends first, then Magpie earns Auto.' },
        { href: '/features/tests-and-traces/', icon: 'flask', title: 'Tests and Traces', text: 'Replay past chats and see every step.' },
      ],
    }),
    faq({
      title: 'Questions about <em>knowledge</em>',
      items: [
        ['How fast does Magpie learn a new article?', 'Within 15 minutes of publishing it in your help center. Websites are read again every day, and files as soon as you upload them.'],
        ["Can I keep something out of Magpie's answers?", 'Yes. Leave the article as a draft, remove the website or file, and Magpie stops using it.'],
        ['What if no article covers the question?', "Magpie doesn't guess. It hands the chat to your team with a note, which also tells you what article to write next."],
      ],
    }),
    cta({ title: 'Give Magpie your <em>help content</em>', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']] }),
  ],
};
