// The homepage, with styles (assets/home.css) and motion (assets/home.js) of its own on top of the shared ones.
// Everything readers see is in this HTML; the script only moves it.
import { brand, figure, glyph, icon, tile } from '../kit.mjs';
import { LINKS } from '../layout.mjs';
import { cta, questionList } from '../sections.mjs';
import { agents, lifecycle } from './_home-build.mjs';
import { MAGPIE_FACE, face } from './_home-demos.mjs';
import { features } from './_home-features.mjs';

const named = (picture, text) => `<span class="nm">${picture}<span>${text}</span></span>`;
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

const CHANNELS = [
  ['WhatsApp', 'WhatsApp'], ['Instagram', 'Instagram'], ['Messenger', 'Messenger'], ['Email', 'Email'], ['Website chat', 'Chat'],
  ['Telegram', 'Telegram'], ['LINE', 'LINE'], ['TikTok', 'TikTok'], ['X', 'X'], ['SMS', 'SMS'],
];

// Channel picker: one chat per channel, and the script shows the one picked.
const CHATS = [
  { customer: 'maya', question: "Can I skip next month's delivery?", answer: 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', note: 'Fact check passed' },
  { customer: 'jordan', question: 'Can I return a bag of beans I opened?', answer: 'Yes. You have 30 days from delivery, even if the bag is open. The returns page has the steps.', note: 'Fact check passed' },
  { customer: 'priya', question: 'This is my third late order. I want a manager.', answer: "I'm sorry about that. I've passed this to our team with the full chat, so you won't need to repeat yourself.", note: 'Handed to a person', waiting: true },
  { customer: 'sam', question: 'Do you ship to Canada?', answer: 'Yes. Canada Standard is $14 and takes 5 to 10 business days.', note: 'Fact check passed' },
  { customer: 'ana', question: 'Why do I see two charges?', answer: 'You were charged once. The second line is a card hold, and your bank drops it in 3 to 5 days.', note: 'Checked in Stripe' },
];
const channelButtons = CHANNELS.map(([name, id], i) => `<button type="button" aria-pressed="${i === 0}">${brand(id)}${name}</button>`).join('');
const channelChats = CHANNELS.map(([name, id], i) => {
  const chat = CHATS[i % CHATS.length];
  return `<div class="chat"${i ? ' hidden' : ''}><div class="hd"><svg aria-hidden="true"><use href="#b-tide"/></svg>Tidewell Coffee on ${name}<span class="ic">${brand(id)}</span></div><div class="ln fade">${face(chat.customer)}<p class="q">${chat.question}</p></div><div class="ln r fade" style="--d:350ms"><p class="a">${chat.answer}</p>${MAGPIE_FACE}</div><span class="tag fade${chat.waiting ? ' w' : ''}" style="--d:650ms">${chat.note}</span></div>`;
}).join('');

// Use cases: each has a photo from that industry (assets/photos/industries/) and a short chat.
const USE_CASES = [
  {
    business: 'Northwind Outfitters', badge: 'north', customer: 'jordan', channel: 'Instagram',
    href: '/online-stores/', linkText: 'See online stores', title: 'AI agent for online stores',
    text: 'Magpie answers product, shipping and returns questions from your own pages at any hour, and hands the tricky ones to your team with a note.',
    question: 'Is the Ridge jacket warm enough for skiing?',
    answer: "It's a rain shell, so you'd want a warm layer under it. For skiing, take a look at the Summit jacket, which is insulated.",
    proof: 'From your product pages',
    photo: 'clothing', alt: 'A clothing shop, with one person bagging an order and another at a laptop',
  },
  {
    business: 'Ledgerly', badge: 'ledger', customer: 'leo', channel: 'Chat',
    href: '/b2b-software/', linkText: 'See software companies', title: 'AI agent for B2B software',
    text: "Magpie answers how-to questions from your docs, checks Linear for known bugs and Stripe for the account's charges, and sends the hard ones to the right team.",
    question: 'CSV export has been broken since yesterday. What is going on?',
    answer: 'This is a known bug with exports over 10,000 rows, and the fix is planned for this week. Exporting one month at a time works until then.',
    proof: 'Checked in Linear',
    photo: 'software', alt: 'A developer at a desk with code on two screens',
  },
  {
    business: 'Kestrel Pay', badge: 'kestrel', customer: 'keren', channel: 'Chat',
    href: '/industries/fintech/', linkText: 'See fintech', title: 'AI agent for fintech',
    text: "Magpie checks who it's talking to before it looks anything up, and hides card numbers before the AI sees them.",
    question: 'Why is my transfer still pending? I sent it at 6 last night.',
    answer: 'Transfers sent after 5 pm clear the next business day, so yours will land tomorrow morning.',
    proof: 'Fact check passed',
    photo: 'payments', alt: 'Two customers paying with a phone at a card reader',
  },
  {
    business: 'Alder Bay Hotel', badge: 'alder', customer: 'hana', channel: 'WhatsApp',
    href: '/industries/travel/', linkText: 'See travel and hospitality', title: 'AI agent for travel and hospitality',
    text: 'Magpie answers booking, change and baggage questions from your own policies at any hour, and hands urgent trips to your team.',
    question: 'Hi! Our flight lands at 1:40. Can we still check in tonight?',
    answer: 'Welcome, Hana! Our front desk is open 24 hours, so you can check in whenever you arrive.',
    proof: 'Answered at 2:03 in the morning',
    photo: 'hotel', alt: 'A guest checking in at a hotel front desk',
  },
  {
    business: 'Westmere College', badge: 'west', customer: 'noah', channel: 'Chat',
    href: '/industries/education/', linkText: 'See education', title: 'AI agent for education',
    text: 'Magpie answers enrollment, billing and how-to questions from your own help content, even at 2 a.m. before a deadline, and passes the rest to your team.',
    question: 'When does spring enrollment close? I still have to finish my application.',
    answer: 'March 15 at midnight. You can finish your application in your student portal.',
    proof: 'From your key dates page, 11:48 PM',
    photo: 'college', alt: 'Two students studying together in a library',
  },
  {
    business: 'Loomstall', badge: 'loom', customer: 'kofi', channel: 'Email',
    href: '/industries/marketplaces/', linkText: 'See marketplaces', title: 'AI agent for marketplaces',
    text: 'Buyers and sellers ask different questions. Magpie answers each from the right help content and sends payouts and disputes to your team.',
    question: "When do I get paid for last week's orders?",
    answer: 'Payouts go out every Monday for orders delivered by Friday.',
    proof: 'From the seller help center',
    photo: 'maker', alt: 'A smiling potter putting a finished piece on a shelf',
  },
  {
    business: 'Saltmoor Studio', badge: 'salt', customer: 'nina', channel: 'Instagram',
    href: '/industries/wellness/', linkText: 'See health and wellness', title: 'AI agent for health and wellness',
    text: 'Magpie answers membership, booking and billing questions for gyms, studios and wellness brands, and hands anything personal to your team.',
    question: 'Hi! Can I move my 6 pm spin class tomorrow to Thursday?',
    answer: "Yes. You can move a class for free up to 2 hours before it starts, in the app under Bookings. Thursday's spin classes are at 7 am and 6 pm.",
    proof: 'Fact check passed',
    photo: 'gym', alt: 'A row of people riding bikes in an indoor cycling class',
  },
];
const useCaseCard = (item, i) => `<article class="uc" style="--i:${i}"><div><p class="logo2"><svg aria-hidden="true"><use href="#b-${item.badge}"/></svg>${item.business}</p><h3>${item.title}</h3><p>${item.text}</p><a class="link" href="${item.href}">${item.linkText}</a></div><div class="scene"><img src="/assets/photos/industries/${item.photo}.webp" alt="${item.alt}" width="1360" height="1080" loading="lazy"><div class="talk"><div class="ln an" style="--t:.5s">${face(item.customer, item.channel)}<p class="q">${item.question}</p></div><div class="ln r an" style="--t:1.6s"><p class="a">${item.answer}<span class="dots" aria-hidden="true">${repeat(3, n => `<i style="--n:${n}"></i>`)}</span></p>${MAGPIE_FACE}</div><small class="an" style="--t:3s">${glyph('check')} ${item.proof}</small></div></div></article>`;

const FAQ = [
  ['What is Magpie?', 'Magpie is the AI agent inside MagpieReply. It learns your business from your help center, websites and files, then answers buyers and customers on chat, email, WhatsApp and more. Your team can approve its replies, or let it answer on its own.'],
  ['Can it help us sell?', "Yes. Magpie answers product, price and shipping questions from your own content while people are deciding, and passes anyone who wants to talk to your sales team with the full chat. It doesn't take orders or book meetings."],
  ['Does it make things up?', "Every reply is checked against your sources before it goes out. If Magpie can't back up an answer, it hands the chat to a person with a short note."],
  ['How long does setup take?', "It depends on how much content you have. Magpie reads your website and drafts its own setup, so most of your time goes into reviewing and testing its answers."],
  ['Can it answer the phone?', "Yes, in early access. A voice agent answers your number, takes messages and passes callers to a person. Every call lands in the same inbox, with a summary and what was said. Write to us and we'll turn it on for your account."],
  ['Which channels does it work on?', 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, TikTok, X and SMS, all in one shared inbox.'],
  ["Can it look up a customer's account?", "Yes. Connect Stripe or Linear in one click. Magpie reads only the records that belong to the customer it's talking to, and it can't change anything."],
  ['What does it cost?', 'Starter is $49 a month and Growth is $149 a month, each with a set number of AI conversations. Larger teams can talk to us about Scale.'],
];

// The opening's picture: Magpie answers one chat from the help center, and hands a sales lead to the team.
const FOUND = [['Ships to Canada', 'Found'], ['Canada Standard is $14', 'Found'], ['5 to 10 business days', 'Found']];
const openingPicture = `<div class="show" aria-hidden="true"><div class="chatwin fade" style="--d:200ms"><div class="wintop"><i></i><i></i></div><div class="winchat"><p class="q fade" style="--d:600ms">Do you ship to Canada?</p><p class="a fade" style="--d:1300ms">Yes. Canada Standard is $14 and takes 5 to 10 business days.</p><div class="found fade" style="--d:1900ms"><p><b>${glyph('shield')}Fact check</b><span class="tag">Passed</span></p>${FOUND.map(([claim, result]) => `<p>${claim}<span class="tag">${result}</span></p>`).join('')}</div></div></div><div class="mate fade" style="--d:2500ms"><p><b>Elena Ruiz</b><small>new sales lead</small></p><img src="/assets/photos/small/traveler.webp" alt="" width="520" height="480"><p class="ask2">Can someone call me about a group booking?</p><span>Read Magpie's note</span><span>Reply to Elena</span></div></div>`;
const channelStrip = `<div class="frame apps" id="apps"><p class="mono">Works on the apps your customers already use</p>${CHANNELS.map(([name, id]) => `<span>${brand(id)}${name}</span>`).join('')}</div>`;
const opening = `<section class="start"><div class="frame split"><div><h1><span class="up"><span>AI Agents for</span></span><span class="up"><span style="--d:90ms"><b>Customer-Facing</b> Teams</span></span></h1><p class="lead fade" style="--d:220ms">Magpie answers buying questions, sorts out support issues and checks every reply before it goes out. Your team steps in when a person is needed.</p><div class="actions fade" style="--d:320ms"><a class="btn" href="${LINKS.SIGNUP}">Get started</a><a class="link" href="#trip">See how it works</a></div></div>${openingPicture}</div>${channelStrip}</section>`;

const promise = `<section class="row"><div class="frame said"><p id="said">Magpie reads your website, help articles and files, then answers customers on chat, email and WhatsApp. <span>It checks every reply against those sources before it goes out.</span></p></div></section>`;

const questionStory = `<section class="trip" id="trip"><div class="pin"><div class="head"><h2>How Magpie answers a question</h2><p class="sub">Keep scrolling to see what Magpie does between a customer's message and its reply.</p></div><div class="nodes" id="nodes"><svg aria-hidden="true"><path class="t0"/><path class="t1" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/><circle id="dot" r="8"/></svg>
<article class="node" style="--x:13%;--y:27%"><div class="hd2">${face('maya', 'WhatsApp', 'lg')}<span style="display:block!important">Maya Chen<br><small class="sub">on WhatsApp</small></span></div><h3>Hi, I got charged twice for order #4821??</h3></article>
<article class="node" style="--x:31.5%;--y:74%"><div class="hd2">${tile('shield')}<h3>Magpie checks who's asking</h3></div><div><span>${glyph('user')}Email</span><span class="tag">Verified</span></div><div><span>${glyph('lock')}Private details</span><span class="tag">Hidden</span></div></article>
<article class="node" style="--x:50%;--y:27%"><div class="hd2">${tile('search')}<h3>It looks up the facts</h3></div><div><span>${brand('Stripe')}Nov 12, $86.00</span><span class="tag">Paid</span></div><div><span>${brand('Stripe')}Nov 12 hold</span><span class="tag">Released</span></div><div><span>${glyph('book')}Help center</span><span class="tag">1 article</span></div></article>
<article class="node" style="--x:68.5%;--y:74%"><div class="hd2">${tile('check')}<h3>It checks its own reply</h3></div><div><span>Charged once</span><span class="tag">Found</span></div><div><span>Second line is a hold</span><span class="tag">Found</span></div><div><span>Drops in 3 to 5 days</span><span class="tag">Found</span></div></article>
<article class="node end" style="--x:87%;--y:27%"><div class="hd2">${MAGPIE_FACE}<h3>The reply goes out</h3></div><p>Sorry for the worry, Maya. You were charged once, $86.00 on Nov 12. The second line is a card hold, and your bank drops it in 3 to 5 days.</p></article></div></div></section>`;

const channelPicker = `<section class="row"><div class="frame split"><div><h2>Reply on the apps your customers already use</h2><p class="lead" style="margin-top:20px">Pick an app to see how the chat looks to your customer. On your side, they all land in one list your whole team shares.</p><div class="chips" id="chips">${channelButtons}</div><p style="margin-top:26px"><a class="link" href="${LINKS.DEMO}">Try the live demo</a></p></div><div class="meet"><div class="phone" id="stage" aria-live="polite">${channelChats}</div></div></div></section>`;

const integrations = `<section class="row"><div class="frame"><div class="head"><h2>Connect your tools in one click</h2><p class="sub">Approve MagpieReply on the app's own sign-in page, and Magpie can look things up for the customer it's talking to. It only reads.</p></div><div class="apps2"><div>${brand('Stripe')}<span>Stripe<small>Early access</small></span></div><div>${brand('Linear')}<span>Linear<small>Early access</small></span></div><div>${brand('Slack')}<span>Slack<small>Included</small></span></div><div>${brand('Translate')}<span>Google Translate<small>Included</small></span></div><div>${brand('Dialogflow')}<span>Dialogflow<small>Included</small></span></div><div>${brand('HubSpot')}<span>HubSpot<small>Coming</small></span></div><div>${brand('Shopify')}<span>Shopify<small>Coming</small></span></div></div></div></section>`;

const useCases = `<section class="row" id="uses"><div class="frame" style="padding-bottom:40px"><div class="head" style="margin:0"><h2>MagpieReply for your industry</h2><p class="sub">The same Magpie, tuned to the questions your customers ask most. Here's a typical one from each kind of team.</p></div></div><div class="uses" id="uclist">${USE_CASES.map(useCaseCard).join('')}<p class="small" style="margin-top:28px">These are example businesses. Stripe and Linear lookups are in early access.</p></div></section>`;

const calculator = `<section class="row"><div class="frame split"><div><h2>Estimate your monthly cost</h2><p class="lead" style="margin-top:20px">Move the sliders to match a normal month. You'll see what each plan would cost, extras included, so there's less guesswork before you sign up.</p><p class="sub" style="margin-top:16px">Growth also adds Stripe and Linear lookups, which can be worth it even when Starter costs less.</p><div class="coins">${figure('coins')}<p class="mono"><span>Starter</span><span>Growth</span></p><p class="small">Each coin stands for about $25 a month.</p></div></div>
<div class="box"><label for="conv"><span>${glyph('chat')}AI conversations a month</span> <output id="co"></output></label><input id="conv" type="range" min="100" max="3000" step="50" value="600"><label for="seat"><span>${glyph('users')}People on your team</span> <output id="so"></output></label><input id="seat" type="range" min="1" max="25" value="4"><div class="res" id="res" aria-live="polite"></div><p class="small" style="margin-top:14px">Extra seats are $15 a month and extra AI conversations are $0.10 each.</p></div></div></section>`;

const team = `<section class="row"><div class="frame"><div class="team" role="img" aria-label="A smiling customer support team wearing headsets"><div><h3>A person is always close by</h3><p class="sub" style="margin-top:8px">Hard chats reach your team with a short note, so nobody asks the customer twice.</p><div class="nm">${face('priya', 'Messenger')}<span>Third late order. The customer asked for a manager.</span></div><div class="nm">${face('keren')}<span>Assigned to Keren Ito</span></div></div></div></div></section>`;

const pricing = `<section class="row" id="pricing"><div class="frame split" style="align-items:start"><div><h2>Every channel and an AI agent, from $49</h2><p class="lead" style="margin:20px 0 34px">Flat plans with Magpie built in. Conversations your team handles alone are always free.</p><div class="actions"><a class="btn" href="${LINKS.SIGNUP}">Get started</a><a class="link" href="/pricing/">Compare plans</a></div></div>
<div class="price"><div><span class="nm">${glyph('chat')}Starter</span><span>$49 <small>a month</small></span><small class="d">3 seats and 300 AI conversations a month, with every channel in one inbox. Use team approval or Auto mode.</small></div><div><span class="nm">${glyph('chart')}Growth</span><span>$149 <small>a month</small></span><small class="d">10 seats and 1,000 AI conversations a month, plus Stripe and Linear lookups. Proven on your past chats first.</small></div><div><span class="nm">${glyph('globe')}Scale</span><span><a class="link" href="${LINKS.CONTACT}">Talk to us</a></span><small class="d">Everything in Growth, with custom seats and AI volume, onboarding help and volume pricing.</small></div><div><span class="nm">${glyph('user')}Extra seat</span><span>$15 <small>a month</small></span></div><div><span class="nm">${glyph('bolt')}Extra AI conversation</span><span>$0.10 <small>each</small></span></div><p class="small" style="margin-top:16px">These are early access prices.</p></div></div></section>`;

const questions = `<section class="row" id="faq"><div class="frame"><div class="head"><h2>Questions</h2><p class="sub">Something else? Write to <a class="accent" style="text-decoration:underline" href="${LINKS.CONTACT}">hello@magpiereply.com</a>.</p></div>${questionList(FAQ.map(([question, answer], index) => `<details${index ? '' : ' open'}><summary>${question}</summary><p>${answer}</p></details>`).join(''))}</div></section>`;

const closing = cta();

export default {
  path: '/',
  title: 'MagpieReply: AI Agents for Customer-Facing Teams',
  description: 'Magpie answers buying questions, sorts out support issues and checks every reply before it goes out. Your team steps in when a person is needed.',
  styles: ['home.css'],
  scripts: ['home.js'],
  sections: [opening, agents, promise, lifecycle, features, team, questionStory, channelPicker, integrations, useCases, calculator, pricing, questions, closing],
};
