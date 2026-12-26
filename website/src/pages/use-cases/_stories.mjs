// The support examples for flow() in src/flow.mjs. The Magpie and Product overview pages play them too.
import * as V from '../../visuals.mjs';
import { pageCard } from './_visuals.mjs';

export const SUPPORT_STORIES = [
  {
    tab: 'Charged twice',
    customer: ['Maya Chen', 'whatsapp'],
    q: 'Hi, I got charged twice for my order.',
    verify: 'code',
    look: ['stripe', 'book'],
    seen: 'Stripe shows two payments of $34.00 on the same day.',
    screen: V.stripeCharges({ customer: 'maya.chen@hey.com', rows: [["FG-10411","Nov 9, 10:02","$34.00","Paid",false],["FG-10411","Nov 9, 10:02","$34.00","Duplicate",true]] }),
    facts: ['Two payments of $34.00', 'Both on November 9'],
    a: "You're right, Maya. Your order was paid twice on November 9. I'm asking our billing team to refund one payment.",
    person: { name: 'Keren Ito', team: 'Billing', why: 'Refunds always need a person, and the summary already says what happened.', note: 'Order FG-10411 was paid twice on November 9, $34.00 each time. Maya would like one payment back.', reply: "Hi Maya, I've refunded the extra $34.00. It takes 5 to 10 business days to reach your card." },
  },
  {
    tab: 'Delivery day',
    customer: ['Kenji Ito', 'chat'],
    q: 'Can I change my delivery day?',
    look: ['book', 'globe'],
    seen: 'The article gives the steps, and the time limit for a change.',
    screen: pageCard({ url: "help.tidewellcoffee.com", label: "Help center", title: "Change your delivery", paras: ["Go to Account, then Deliveries. <span class=\"ui-mark\">Changes before noon count for the next delivery.</span>"] }),
    facts: ['Found under Account, Deliveries', 'Changes before noon count for the next one'],
    a: 'Yes. Go to Account, Deliveries and pick a new day. Changes made before noon count for the next delivery.',
  },
  {
    tab: 'Upset customer',
    customer: ['Priya Nair', 'messenger'],
    q: 'Third late order this month. I want a manager.',
    asked: "Priya is upset and asks for a manager, so Magpie doesn't try to solve it alone.",
    a: "I'm sorry, Priya. I'm bringing in a teammate who can look into this with you.",
    person: { name: 'Tom Reyes', team: 'Support', why: 'Tom sees the history and the reason before saying hello.', note: 'Third late order this month (#5110). Priya asked for a manager.', reply: "Hi Priya, I'm Tom, the support manager. I'm sorry. I'm sending order #5110 again today, free of charge." },
  },
];
