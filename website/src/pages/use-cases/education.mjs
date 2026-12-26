import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, twoUp, useCasePage } from './_shared.mjs';
import { chatWidget, handoffCard, inboxScene, knowledgeCard, pageCard, threadWindow } from './_visuals.mjs';

const SCHOOL = { title: 'Westmere College', color: '#5f3dc4' };

const ROWS = [
  { name: 'Aisha Bello', color: '#e8590c', ch: 'whatsapp', time: '0:41', text: 'How do I submit an assignment on the course platform?', pills: [V.STATUS.drafted] },
  { name: 'Jamie Park', color: '#1971c2', ch: 'chat', time: '23:48', text: 'When does spring enrollment close?', pills: [V.STATUS.solved] },
  { name: 'Noah Fischer', color: '#495057', ch: 'email', time: '23:15', text: 'Can I defer my start to the fall?', pills: [V.STATUS.handed] },
  { name: 'Luis Ortega', color: '#2b8a3e', ch: 'chat', time: '22:52', text: 'Do I need a recommendation letter?', pills: [V.STATUS.solved] },
  { name: 'Priya Raman', color: '#c2255c', ch: 'email', time: '22:30', text: "Was my son's spring tuition charged twice?", pills: [V.STATUS.drafted] },
  { name: 'Hana Mori', color: '#7048e8', ch: 'instagram', time: '21:05', text: 'Is the library open on Sunday?', pills: [V.STATUS.solved] },
];

const assignment = inboxScene({
  rows: ROWS,
  listTitle: 'Student help',
  thread: {
    name: 'Aisha Bello',
    ch: 'whatsapp',
    badges: [V.pill('Tech help', 'blue')],
    messages: [
      V.msgIn("How do I submit an assignment on the course platform? It's due at 9 tomorrow.", 'Aisha Bello · WhatsApp · 0:41'),
      V.draft({
        text: 'Open the course, choose Assignments, then Submit. You can replace your file as many times as you like until the deadline.',
        sources: [{ icon: 'file', name: 'Course platform guide.docx' }],
      }),
    ],
    footer: V.composer(),
  },
  side: {
    cards: [
      V.factCheck({ claims: [['Course, then Assignments, then Submit', true], ['Files can be replaced until the deadline', true]] }),
      V.sources([{ icon: 'file', name: 'Course platform guide.docx', sub: 'File · Submitting work', tag: 'File' }, { icon: 'file', name: 'Student handbook.pdf', sub: 'File · Deadlines', tag: 'File' }]),
    ],
  },
  minHeight: 520,
});

export default useCasePage({
  path: '/industries/education/',
  title: 'For education',
  description: 'Magpie answers enrollment, billing and how-to questions for schools, online courses and edtech from your own help content, at any hour, and passes the rest to your team.',
  crumb: 'Education',
  heroCopy: {
    title: 'Every student gets <em>an answer tonight.</em>',
    lead: 'Magpie answers enrollment, billing and how-to questions from your own help content, even at 2 a.m. before a deadline, and passes the rest to your team.',
    note: ['Any hour', 'Answers from your handbook', 'Offices get a note'],
    visual: stage({
      tone: 'lilac',
      content: pair(
        chatWidget({ ...SCHOOL, sub: 'Admissions · Magpie answers right away', messages: [['c', 'When does spring enrollment close? I still have to finish my application.'], ['m', 'March 15 at midnight. You can finish your application in your student portal.', 'Magpie · 11:48 pm']] }),
        V.sources([{ icon: 'globe', name: 'Key dates', sub: 'westmere.college/admissions', tag: 'Page' }, { icon: 'book', name: 'How to apply', sub: 'Help center', tag: 'Article' }]),
      ),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'Help people choose <em>the right course</em>',
      lead: "Picking a course is a big decision, and people have a lot of small questions first. Magpie answers from your course pages, and sends the personal ones to admissions.",
      ticks: [
        '<b>Entry requirements,</b> start dates and costs',
        '<b>Online or on campus,</b> full or part time',
        '<b>Open days,</b> with the link to sign up',
      ],
      visual: stage({
        content: pair(
          chatWidget({ ...SCHOOL, messages: [['c', 'Can I study nursing part time?'], ['m', 'Yes. The part-time course takes four years, with classes on two evenings a week. It starts in September.', 'Magpie · Course page']] }),
          handoffCard({ team: 'Admissions', text: 'Interested in part-time nursing. Works full time, and asks if past study can count.', assignee: 'Tom Reyes', color: '#5f3dc4' }),
        ),
      }),
    }),
    split({
      title: 'Dates, steps and requirements, <em>answered on time</em>',
      lead: 'Magpie answers from your website, help center and handbook, so students get the right date the night before a deadline.',
      ticks: [
        '<b>Deadlines</b> and key dates',
        '<b>Application steps</b> and documents',
        '<b>Course and program</b> details',
        '<b>Every answer</b> lists its source',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          pageCard({ url: 'westmere.college/admissions/key-dates', label: 'Admissions', title: 'Key dates for spring', paras: ['Spring applications close on <span class="ui-mark">March 15 at midnight</span>.', 'Upload letters and documents in your student portal, under Documents.'] }),
          threadWindow({
            thread: {
              name: 'Luis Ortega',
              ch: 'chat',
              messages: [
                V.msgIn('Do I need a recommendation letter?', 'Luis Ortega · Website chat'),
                V.msgOut('Yes, one letter from a teacher or employer. Upload it in your portal under Documents.', 'Magpie · Auto mode'),
                V.sys('Fact check passed · How to apply'),
              ],
            },
          }),
        ),
      }),
    }),
    split({
      flip: true,
      state: 'beta',
      title: 'Payment questions, <em>answered with the facts</em>',
      lead: "Connect Stripe and Magpie explains a student's own charges. Refunds and payment plans stay with your team.",
      ticks: [
        '<b>Charges explained</b> with their date and amount',
        '<b>Double payments</b> found and flagged',
        '<b>Only for the student</b> who proved who they are',
        '<b>Payment plans</b> go to your billing team',
      ],
      visual: stage({
        content: pair(
          V.stripeCharges({ customer: 'jamie@example.edu', rows: [['Spring tuition', 'Jan 10', '$1,200.00', 'Paid', false], ['Course materials', 'Jan 10', '$80.00', 'Paid', false]] }),
          handoffCard({ team: 'Billing', text: 'Student asks to split spring tuition into monthly payments. Payment plans are handled by Billing.', assignee: 'Grace Liu', color: '#0b7285' }),
        ),
      }),
    }),
    scene({
      title: 'Answers when students <em>actually study</em>',
      screen: assignment,
      items: [
        ['A student asks late', 'Most questions come after hours.'],
        ['From your own rules', 'With the page it used.'],
        ['The office takes the rest', 'With a note waiting in the morning.'],
      ],
    }),
    twoUp({
      title: 'Your handbook, read for you, and <em>the rest to the right office</em>',
      cards: [
        {
          title: 'Your handbook, read for you',
          text: 'Upload your student handbook, course guides and FAQs as PDF or Word files, or add websites of up to 50 pages. Magpie answers how-to questions from them, tables included, and catches up when you replace a file.',
          tone: 'mint',
          screen: knowledgeCard({ title: 'Knowledge · Files', rows: [['file', 'Student handbook.pdf', '84 pages', 'Ready'], ['file', 'Course platform guide.docx', 'Word file', 'Ready'], ['globe', 'westmere.college/faq', '20 pages', 'Read daily']] }),
        },
        {
          title: 'The rest goes to the right office',
          text: 'Rules send admissions, billing and tech questions to teams like Admissions and Billing, by keyword or inbox. Magpie leaves a note when it hands off, and business hours set an away message.',
          screen: handoffCard({ team: 'Admissions', text: 'Student asks to defer their start to the fall. Not covered in the handbook.', assignee: 'Tom Reyes', color: '#5f3dc4' }),
        },
      ],
    }),
  ],
  relatedKeys: ['stores', 'b2b', 'fintech'],
  faqTitle: 'Questions from <em>schools and course teams</em>',
  faqItems: [
    ['Can Magpie see grades or student records?', "No. Magpie reads your help content and the apps you connect, like Stripe. It doesn't connect to student records."],
    ['Can students and parents use the same chat?', "Yes. Everyone writes in the same chat or email, and your team sees who's who in their contact profile."],
    ["What if the handbook doesn't cover it?", 'Magpie hands the question to your team with a note, which also tells you what to add to the handbook.'],
  ],
  close: { title: 'Answers for every student, <em>any hour</em>' },
});
