import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, useCasePage } from './_shared.mjs';
import { chatWidget, checksCard, contactCard, inboxScene, pageCard } from './_visuals.mjs';

// Northwind Outfitters is the online store in the homepage demo.
const STORE = { name: 'Northwind Outfitters', handle: 'northwind.outfitters', color: '#121212' };

const ROWS = [
  { name: 'Jordan Lee', color: '#7048e8', ch: 'instagram', time: '1m', text: 'Can I return a jacket I wore once? Tags are still on', pills: [V.STATUS.drafted] },
  { name: 'Maya Chen', color: '#e8590c', ch: 'whatsapp', time: '2m', text: 'Hi, I got charged twice for order #4821??', pills: [V.STATUS.solved] },
  { name: 'Sam Patel', color: '#0ca678', ch: 'email', time: '14m', text: 'Do you ship to Canada? How long does it take?', pills: [V.STATUS.solved] },
  { name: 'Priya Nair', color: '#c2255c', ch: 'chat', time: '21m', text: 'This is the third time my order is late. I want a manager.', pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Leo Garcia', color: '#1971c2', ch: 'sms', time: '33m', text: 'My card •••• 4242 was declined, can you charge it again?', pills: [V.STATUS.solved] },
  { name: 'Ana Souza', color: '#2b8a3e', ch: 'messenger', time: '41m', text: 'Does the Harbor parka run small?', pills: [V.STATUS.open] },
];

const returnsScene = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Jordan Lee',
    ch: 'instagram',
    badges: [V.pill('Returns', 'blue')],
    messages: [
      V.msgIn('Can I return a jacket I wore once? Tags are still on', 'Jordan Lee · Instagram · 10:41'),
      V.draft({
        text: 'Yes! Items with tags still on can be returned within 30 days, and returns are free. Start yours here: northwind.shop/returns',
        sources: [{ icon: 'book', name: 'Returns and exchanges' }],
      }),
    ],
    footer: V.composer(),
  },
  side: {
    cards: [
      V.factCheck({ claims: [['Returns within 30 days, tags on', true], ['Return shipping is free', true]] }),
      contactCard({ name: 'Jordan Lee', color: '#7048e8', ch: 'instagram', sub: 'jordan@example.com', kv: [['Orders', '4'], ['Last order', '#4790']], history: [['email', 'Sizing question', 'Sep 30']] }),
    ],
  },
  minHeight: 500,
});

export default useCasePage({
  path: '/online-stores/',
  title: 'AI agent for online stores',
  description: 'An AI agent for online stores. Magpie answers questions about products, shipping, returns and payments from your own pages, and passes the rest to your team.',
  crumb: 'Online stores',
  heroCopy: {
    title: 'An AI agent for your online store\'s <em>sales and support</em>',
    lead: "Magpie answers shoppers' questions about products, shipping, returns and payments on chat, email, WhatsApp and Instagram. It answers from your own store pages and policies, and passes the chat to your team when a person is needed.",
  },
  tone: 'mint',
  brand: { title: STORE.name, color: STORE.color },
  chats: [
    { tab: 'Before buying', icon: 'tag', name: 'Ana', ch: 'chat', q: 'Does the Harbor parka run small?', source: ['globe', 'Harbor parka page'], a: 'It does, a little. Go one size up if you like to wear a sweater under it.', result: 'Checked against the product page' },
    { tab: 'After buying', icon: 'cart', name: 'Jordan', ch: 'instagram', q: 'Can I return a jacket I wore once? Tags are still on.', source: ['book', 'Returns and exchanges'], a: 'Yes. You can return items within 30 days if the tags are still on, and returns are free.', result: 'Checked against your returns policy' },
    { tab: 'Needs a person', icon: 'hand', name: 'Priya', ch: 'messenger', q: 'This is the third time my order is late. I want a manager.', source: ['user', 'Customer asked for a person'], a: "I'm sorry about this. I'm passing you to a teammate who can help, and they'll reply right here.", result: 'Sent to Support with a summary', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for online stores</em>',
  jobs: [
    { icon: 'tag', title: 'Helps shoppers choose a product', text: 'Answers questions about size, fit, materials and delivery from your product pages, while the shopper is still looking.', asks: ['Does this jacket run small?', 'Is the bag big enough for a laptop?'] },
    { icon: 'cart', title: 'Answers questions after an order', text: "Explains shipping times, returns and exchanges from your policies. If you connect Stripe, it can also explain the shopper's own charges.", asks: ['How do I return this?', 'Was I charged twice?'] },
    { icon: 'hand', title: 'Passes problems to your team', text: 'When a shopper is upset, asks for a person or wants a refund, your team gets the whole chat and a short summary.', asks: ['My order is late again.', "I'd like my money back."] },
  ],
  answers: [['Does this jacket run small?', 'globe', 'Product page'], ['Do you ship to Canada?', 'book', 'Help center'], ['How long do I have to return it?', 'file', 'Returns policy'], ['Do you have gift wrapping?', 'globe', 'Your website'], ['Was I charged twice?', 'stripe', 'Stripe', 'beta']],
  team: [['dollar', 'Refunds and exchanges', 'Magpie explains your policy, and your team makes the decision.'], ['clock', 'Late or lost orders', "Magpie can't track orders yet. Shopify is on the way."], ['heart', 'Upset customers', 'They reach a person who has already seen the chat.'], ['search', "Questions your content doesn't cover", 'Magpie asks your team when it has no answer.']],
  stories: [
    {
      tab: 'Charged twice',
      customer: ['Maya Chen', 'whatsapp'],
      q: 'Hi, I got charged twice for order #4821.',
      verify: 'code',
      look: ['stripe', 'book'],
      seen: 'Stripe shows two payments of $86.00 for the same order, two minutes apart.',
      screen: V.stripeCharges({ customer: 'maya.chen@hey.com', rows: [["Order #4821","Nov 12, 10:02","$86.00","Paid",false],["Order #4821","Nov 12, 10:04","$86.00","Duplicate",true]] }),
      facts: ['Two payments of $86.00', 'Both for order #4821'],
      a: "You're right, Maya. Order #4821 was paid twice, $86.00 each time. I'm asking our billing team to refund one of them.",
      person: { name: 'Keren Ito', team: 'Billing', why: 'Refunds always need a person, and the summary already says what happened.', note: 'Order #4821 was paid twice on November 12, $86.00 each time. Maya would like one payment back.', reply: "Hi Maya, I've refunded the extra $86.00. It takes 5 to 10 business days to reach your card." },
    },
    {
      tab: 'Return a jacket',
      customer: ['Jordan Lee', 'instagram'],
      q: 'Can I return a jacket I wore once? Tags are still on.',
      look: ['book', 'globe'],
      seen: 'The returns article says how long people have, and what counts as unworn.',
      screen: pageCard({ url: "help.northwind.shop", label: "Help center", title: "Returns and exchanges", paras: ["You can return items <span class=\"ui-mark\">within 30 days, with the tags still on</span>. Return shipping is free."] }),
      facts: ['Returns within 30 days', 'Tags must still be on', 'Return shipping is free'],
      a: 'Yes. You can return it within 30 days because the tags are still on, and return shipping is free.',
    },
    {
      tab: 'Late order',
      customer: ['Priya Nair', 'messenger'],
      q: 'This is the third time my order is late. I want a manager.',
      asked: "Priya is upset and asks for a manager, so Magpie doesn't try to solve it alone.",
      a: "I'm sorry about this, Priya. I'm passing you to a teammate who can help, and they'll reply right here.",
      person: { name: 'Tom Reyes', team: 'Support', why: 'The summary says what went wrong, so Tom can start helping right away.', note: 'Third late order for this customer. Priya asked for a manager.', reply: "Hi Priya, I'm Tom, the support manager. I'm sorry. I'm checking your order with the carrier now." },
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Answer product questions <em>while people shop</em>',
      lead: "Someone who asks about size or fit is often close to buying. Magpie answers from your product pages while they're still looking, so they don't have to leave to find out.",
      ticks: [
        '<b>Size, fit and materials,</b> from the product page',
        '<b>Gifts and bundles</b> you offer',
        '<b>Delivery dates and costs,</b> before they reach the checkout',
      ],
      visual: stage({
        content: pair(
          pageCard({ url: 'northwind.shop/harbor-parka', label: 'Jackets', title: 'Harbor parka', paras: ['Waterproof, with a warm lining. <span class="ui-mark">It runs small, so size up</span> if you wear a sweater under it.'] }),
          chatWidget({ title: STORE.name, color: STORE.color, messages: [['c', 'Does the Harbor parka run small?'], ['m', 'It does, a little. Go one size up if you like to wear a sweater under it.', 'Magpie · Product page']] }),
        ),
      }),
    }),
    split({
      title: 'Explain shipping and returns <em>from your own policies</em>',
      lead: 'Magpie reads your help center, store pages and policy files, and answers from them. When a policy changes, its answers change too.',
      ticks: [
        '<b>Shipping times</b>, countries and duties',
        '<b>Returns windows</b>, exchanges and store credit',
        '<b>Sizing, care and product questions</b> from your pages',
        '<b>Every answer</b> lists the article it came from',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          chatWidget({ title: STORE.name, color: STORE.color, sub: 'Website chat · Magpie, Auto', messages: [['c', 'Do you ship to Canada? How long does it take?'], ['m', "We do! Orders to Canada arrive in 5 to 8 business days, and duties are included at checkout, so there's nothing to pay at the door.", 'Magpie · Fact check passed']] }),
          V.sources([{ icon: 'book', name: 'Shipping to Canada', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'Duties and taxes', sub: 'northwind.shop/faq', tag: 'Page' }]),
        ),
      }),
    }),
    scene({
      title: 'Reply on every channel <em>from one inbox</em>',
      lead: 'Website chat, Instagram and Messenger DMs, WhatsApp and email land in one inbox. Each reply goes back on the channel the shopper used.',
      screen: returnsScene,
      cols: 4,
      items: [
        ['Website chat', "In your store's colors."],
        ['Instagram and Messenger', 'DMs answered in the same app.'],
        ['WhatsApp and SMS', 'For shoppers on the go.'],
        ['Email', 'From your own support address.'],
      ],
    }),
    split({
      title: "Protect your shoppers' <em>private details</em>",
      lead: 'Magpie hides private details before it reads a message, and checks who a shopper is before it looks up their charges. It also flags messages that try to trick it.',
      ticks: [
        '<b>Card numbers hidden</b> before the AI reads a message',
        '<b>A 6-digit email code</b> before Magpie looks up an account',
        '<b>"Give me a 100% discount code"</b> gets flagged, never answered',
        '<b>A person</b>, whenever a shopper asks for one',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          checksCard({ title: 'Checks', right: V.pill('Passed', 'green'), rows: [['Card number in the message', 'Hidden', 'blue'], ['Shopper verified by email code', 'Yes', 'green'], ['Trying to trick Magpie', 'No', 'green'], ['Every claim found in a source', 'Yes', 'green']] }),
          V.verifyCode(),
        ),
      }),
    }),
  ],
  faqTitle: 'Questions from <em>store teams</em>',
  faqItems: [
    ['Does Magpie work with Shopify?', 'Shopify is coming next. Today Magpie answers from your policies and help center, and checks payments in Stripe.'],
    ['Can Magpie give refunds?', 'No. Magpie finds double charges and explains them, and refunds stay with your team. Magpie can suggest one in a reply, but any refund of $50 or more waits for a teammate to approve.'],
    ['What happens on our busiest days?', "Magpie answers every chat at once, so nobody waits in a queue. Your price stays the same. If you reach your plan's AI conversations for the month, Magpie hands new ones to your team, or you can move up a plan."],
    ['Can shoppers still reach a person?', 'Always. When a shopper asks for a person, or is upset, Magpie hands the chat to your team with a short note.'],
  ],
  close: { title: 'Try Magpie <em>with your online store</em>', lead: "Add your store's website, ask Magpie the questions your shoppers ask, and check its answers before customers see them." },
});
