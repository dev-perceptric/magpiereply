import { duo, features, logos, pair, photoBand, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, comingNext, scene, useCasePage } from './_shared.mjs';
import { chatWidget, checksCard, contactCard, inboxScene, narrow, pageCard, phoneChat, threadWindow } from './_visuals.mjs';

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
  title: 'For online stores',
  description: 'Magpie answers shipping, returns and payment questions from your own policies on chat, Instagram, WhatsApp and email, and hands the tricky ones to your team.',
  crumb: 'Online stores',
  heroCopy: {
    title: 'Support that keeps <em>shoppers coming back.</em>',
    lead: 'Magpie answers shipping, returns and payment questions from your own policies, at any hour, and hands the tricky ones to your team with a note.',
    note: ['Answers from your policies', 'Double charges found in Stripe', 'A person when it matters'],
    visual: stage({
      tone: 'mint',
      pad: 24,
      content: duo(
        phoneChat({
          kind: 'instagram',
          width: 240,
          ...STORE,
          messages: [
            ['me', 'Can I return a jacket I wore once? Tags are still on.'],
            ['them', 'Yes! Items with tags still on can be returned within 30 days, and returns are free. Start yours at northwind.shop/returns'],
            ['me', 'Amazing, thank you!'],
          ],
        }),
        narrow(V.sources([{ icon: 'book', name: 'Returns and exchanges', sub: 'Help center', tag: 'Article' }])),
      ),
    }),
  },
  body: [
    logos({
      text: 'Answer shoppers on every channel they use, and check their payments in Stripe',
      items: [
        { icon: 'chat', name: 'Website chat' },
        { logo: 'instagram', name: 'Instagram' },
        { logo: 'messenger', name: 'Messenger' },
        { logo: 'whatsapp', name: 'WhatsApp' },
        { icon: 'sms', name: 'SMS' },
        { logo: 'gmail', name: 'Email' },
        { logo: 'stripe', name: 'Stripe' },
        { logo: 'shopify', name: 'Shopify', soon: true },
      ],
    }),
    beforeTheyBuy({
      title: 'Help shoppers <em>pick the right one</em>',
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
      title: 'Answers from your own policy, <em>any hour of the day</em>',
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
    split({
      flip: true,
      state: 'beta',
      title: '"Was I charged twice?" <em>answered in seconds</em>',
      lead: "Connect Stripe in one click. Magpie finds the shopper's own charges and spots double payments. Refunds stay with your team.",
      ticks: [
        '<b>Each charge explained</b> with its date and amount',
        '<b>Double payments</b> found and flagged for your team',
        '<b>Lookups only</b> for the shopper who proved who they are',
        `<b>Order tracking from Shopify</b> ${stateTag('soon')}`,
      ],
      link: ['See integrations', '/integrations/'],
      visual: stage({
        content: pair(
          V.stripeCharges({ customer: 'maya.chen@hey.com', rows: [['Order #4821', 'Nov 12, 10:02', '$86.00', 'Paid', false], ['Order #4821', 'Nov 12, 10:02', 'Hold', 'Released', true]] }),
          threadWindow({
            thread: {
              name: 'Maya Chen',
              ch: 'whatsapp',
              badges: [V.pill('Verified', 'green', 'dot')],
              messages: [
                V.msgIn('Hi, I got charged twice for order #4821??', 'Maya Chen · WhatsApp'),
                V.msgOut('Sorry for the worry, Maya. You were charged once, $86.00 on Nov 12. The second line is a card hold from a retry, and your bank drops it in 3 to 5 days.', 'Magpie · Auto mode'),
              ],
            },
          }),
        ),
      }),
    }),
    photoBand({
      photo: 'shoppers',
      alt: 'Two friends laughing as they walk through a park with shopping bags',
      title: 'Fast answers on busy days, and <em>a person when it matters</em>',
      lead: 'Every chat gets an answer at once, even on your busiest day, from your own article and with its source. Upset shoppers go to your team with a short note.',
      screen: V.handoffNote(),
    }),
    scene({
      title: 'Answer where shoppers <em>already write</em>',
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
      title: "Safe with every <em>shopper's details</em>",
      lead: 'Magpie hides private details before it reads a message, checks who a shopper is before it looks anything up, and turns down tricks.',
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
    features({
      title: 'Everything else <em>a store team needs</em>',
      items: [
        { title: 'Help center for shoppers', text: 'Shipping, returns and sizing articles on your own domain, in every language you sell in.' },
        { title: 'Saved replies and macros', text: "Type a slash to drop in a reply with the shopper's name, or run several steps in one click." },
        { title: 'Business hours', text: 'Magpie answers at night. Your team picks up in the morning with notes waiting.' },
        { title: 'Satisfaction surveys', text: 'Ask shoppers to rate the chat when it ends.' },
        { title: 'Campaigns', text: 'Start a conversation first on website chat, like a welcome message on a product page.' },
        { title: 'Reports', text: 'Reply times, busy hours and what Magpie solved on its own.' },
      ],
    }),
    comingNext(['Order tracking from Shopify', 'Returns and exchanges with approval', 'Recharge subscriptions']),
  ],
  relatedKeys: ['magpie', 'inbox', 'pricing'],
  faqTitle: 'Questions from <em>store teams</em>',
  faqItems: [
    ['Does Magpie work with Shopify?', 'Shopify is coming next. Today Magpie answers from your policies and help center, and checks payments in Stripe.'],
    ['Can Magpie give refunds?', 'No. Magpie finds double charges and explains them, and refunds stay with your team. Magpie can suggest one in a reply, but any refund of $50 or more waits for a teammate to approve.'],
    ['What happens on our busiest days?', 'Magpie answers every chat at once, so nobody waits in a queue. A monthly spending cap keeps AI costs in check.'],
    ['Can shoppers still reach a person?', 'Always. When a shopper asks for a person, or is upset, Magpie hands the chat to your team with a short note.'],
  ],
  close: { title: 'Give shoppers answers <em>in seconds</em>', photo: 'shoppers' },
});
