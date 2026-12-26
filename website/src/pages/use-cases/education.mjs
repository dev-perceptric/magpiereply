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
  title: 'AI agent for education',
  description: 'An AI agent for schools and course providers. Magpie answers questions about courses, deadlines and fees from your own content, and passes the rest to the right office.',
  crumb: 'Education',
  heroCopy: {
    title: 'An AI agent for <em>student and admissions questions</em>',
    lead: "Magpie answers questions about courses, applications, deadlines and fees for schools, colleges and online courses. It answers from your own website and handbook at any hour, and passes personal cases to the right office.",
  },
  tone: 'lilac',
  brand: SCHOOL,
  chats: [
    { tab: 'Choosing a course', icon: 'cap', name: 'Lina', ch: 'chat', q: 'Can I study nursing part time?', source: ['globe', 'Nursing course page'], a: 'Yes. The part-time course takes four years, with classes on two evenings a week. It starts in September.', result: 'Checked against the course page' },
    { tab: 'Applying', icon: 'file', name: 'Jamie', ch: 'chat', q: 'When does spring enrollment close?', source: ['globe', 'Key dates'], a: 'March 15 at midnight. You can finish your application in your student portal.', result: 'Checked against your key dates page' },
    { tab: 'Needs a person', icon: 'hand', name: 'Luis', ch: 'email', q: 'Can I split my tuition into monthly payments?', source: ['dollar', 'Payment plans go to Billing'], a: "Our billing office sets up payment plans. I've passed this on, and they'll reply here.", result: 'Sent to Billing with a summary', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for schools and course providers</em>',
  jobs: [
    { icon: 'cap', title: 'Helps people choose a course', text: 'Explains entry requirements, start dates, costs and study options from your course pages.', asks: ['Can I study part time?', 'What grades do I need?'] },
    { icon: 'clock', title: 'Answers application and deadline questions', text: 'Gives dates, steps and required documents from your website and handbook, including evenings and weekends.', asks: ['When does enrollment close?', 'Do I need a reference letter?'] },
    { icon: 'building', title: 'Sends personal cases to the right office', text: 'Admissions, billing and student services each get their own questions, with a summary of the chat.', asks: ['Can I start in the fall instead?', 'Can I pay monthly?'] },
  ],
  answers: [['Can I study part time?', 'globe', 'Course page'], ['When does enrollment close?', 'globe', 'Key dates page'], ['Do I need a reference letter?', 'book', 'Help center'], ['How do I hand in late work?', 'file', 'Student handbook'], ['What is this tuition charge?', 'stripe', 'Stripe', 'beta']],
  team: [['cap', 'Admissions decisions', 'A person answers anything about one application.'], ['dollar', 'Payment plans and refunds', 'Billing gets the request with the student\'s details.'], ['lock', 'Grades and records', "Magpie doesn't connect to student records."], ['heart', 'Personal problems', 'Your team can take these straight away.']],
  stories: [
    {
      tab: 'Unknown charge',
      customer: ['Jamie Park', 'chat'],
      q: "What's the $80 charge on my account?",
      verify: 'app',
      look: ['stripe', 'book'],
      seen: 'Stripe shows the $80.00 payment next to the spring tuition.',
      screen: V.stripeCharges({ customer: 'jamie@example.edu', rows: [["Course materials","Jan 10","$80.00","This one",true],["Spring tuition","Jan 10","$1,200.00","Paid",false]] }),
      facts: ['$80.00 on January 10', 'It is for course materials'],
      a: "That's the fee for your course materials. It was paid on January 10, on the same day as your spring tuition.",
    },
    {
      tab: 'Payment plan',
      customer: ['Luis Romero', 'email'],
      q: 'Can I split my tuition into monthly payments?',
      asked: 'Your handbook says the billing office sets up payment plans.',
      a: "Our billing office sets up payment plans. I've passed this on, and they'll reply here.",
      person: { name: 'Grace Liu', team: 'Billing', why: 'Grace has the question and the course details in one place.', note: 'Luis asks to split the spring tuition into monthly payments.', reply: 'Hi Luis, yes. We can split it into four payments. Shall I send you the form?' },
    },
    {
      tab: 'Deadline',
      customer: ['Lina Haddad', 'whatsapp'],
      q: 'When does spring enrollment close?',
      look: ['globe', 'book'],
      seen: 'The date is on your admissions page.',
      screen: pageCard({ url: "westmere.college/admissions", label: "Website", title: "Key dates", paras: ["Spring applications close on <span class=\"ui-mark\">March 15 at midnight</span>."] }),
      facts: ['Spring enrollment closes on March 15', 'The deadline is midnight'],
      a: 'March 15 at midnight. You can finish your application in your student portal.',
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Answer course questions <em>before people apply</em>',
      lead: "People usually have a lot of questions before they choose a course. Magpie answers from your course pages, and sends the personal ones to admissions.",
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
      title: 'Answer questions about dates and documents <em>from your own pages</em>',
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
    scene({
      title: 'Answer students <em>in the evening and at weekends</em>',
      screen: assignment,
      items: [
        ['A student asks late', 'Most questions come after hours.'],
        ['From your own rules', 'With the page it used.'],
        ['The office takes the rest', 'With a note waiting in the morning.'],
      ],
    }),
    twoUp({
      title: 'Read your handbook, <em>and send other questions to the right office</em>',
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
  faqTitle: 'Questions from <em>schools and course teams</em>',
  faqItems: [
    ['Can Magpie see grades or student records?', "No. Magpie reads your help content and the apps you connect, like Stripe. It doesn't connect to student records."],
    ['Can students and parents use the same chat?', "Yes. Everyone writes in the same chat or email, and your team sees who's who in their contact profile."],
    ["What if the handbook doesn't cover it?", 'Magpie hands the question to your team with a note, which also tells you what to add to the handbook.'],
  ],
  close: { title: 'Try Magpie <em>with your student questions</em>', lead: 'Add your website and handbook, ask Magpie what students ask, and check its answers before students see them.' },
});
