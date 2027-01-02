// The bill calculator on the compare pages (/compare/…/). The build runs the same sums for the first view and the example
// tables (src/pages/company/_compare.mjs), so the numbers always match. Keep our prices in step with /pricing/.
(() => {
  const PACK_PRICE = 20;
  const PACK_CREDITS = 100;
  const OUR_PLANS = [
    { name: 'Starter', price: 49, credits: 300 },
    { name: 'Growth', price: 149, credits: 1000 },
    { name: 'Business', price: 399, credits: 3000 },
  ];

  const whole = value => value.toLocaleString('en-US');
  const money = value => `$${value.toLocaleString('en-US', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const total = lines => lines.reduce((sum, line) => sum + line.amount, 0);
  const cheapest = bills => bills.reduce((best, bill) => (total(bill.lines) < total(best.lines) ? bill : best));

  // Our cheapest way to cover this many AI conversations: a plan, plus packs of extra credits when that costs less than moving up.
  function magpieBill({ answered }) {
    return cheapest(
      OUR_PLANS.map(plan => {
        const packs = Math.ceil(Math.max(0, answered - plan.credits) / PACK_CREDITS);
        const lines = [{ label: `${plan.name} plan`, math: `${whole(plan.credits)} AI conversations, unlimited teammates`, amount: plan.price }];
        if (packs) lines.push({ label: 'Extra credits', math: `${packs} × $${PACK_PRICE} for ${PACK_CREDITS}`, amount: packs * PACK_PRICE });
        return { lines };
      })
    );
  }

  const seats = (plan, people, price) => ({ label: plan, math: `${people} × $${price}`, amount: people * price });
  const perUse = (label, count, price) => ({ label, math: `${whole(count)} × $${price.toFixed(2)}`, amount: count * price });

  // The cheapest plan with chat and AI on each tool. Prices come from the vendors' pages, listed at the end of each page.
  const BILLS = {
    intercom: ({ people, solved }) => ({ lines: [seats('Essential seats', people, 29), perUse('Fin outcomes', solved, 0.99)] }),
    zendesk: ({ people, solved }) => ({
      lines: [seats('Suite Team agents', people, 55), perUse('AI resolutions past the included ones', Math.max(0, solved - people * 5), 1.5)],
    }),
    freshdesk: ({ people, answered }) => {
      const packs = Math.ceil(answered / 100);
      return { lines: [seats('Omni Growth agents', people, 29), { label: 'AI session packs', math: `${packs} × $49 for 100`, amount: packs * 49 }] };
    },
    'help-scout': ({ people, solved }) => {
      const plan = people > 25 ? ['Plus users', 45] : ['Standard users', 25];
      return { lines: [seats(plan[0], people, plan[1]), perUse('AI resolutions', solved, 0.75)] };
    },
    gorgias: ({ people, answered, solved, byTeam }) => {
      const plans = [
        { name: 'Starter', price: 40, tickets: 50, extra: 0.4, ai: 30, people: 3 },
        { name: 'Basic', price: 90, tickets: 300, extra: 0.4, ai: 30, people: 500 },
        { name: 'Pro', price: 550, tickets: 2000, extra: 0.36, ai: 190, people: 500 },
        { name: 'Advanced', price: 1430, tickets: 5000, extra: 0.36, ai: 530, people: 500 },
      ];
      return cheapest(
        plans
          .filter(plan => people <= plan.people)
          .map(plan => ({
            lines: [
              { label: `${plan.name} plan with AI`, math: `${whole(plan.tickets)} tickets, ${plan.ai} AI interactions`, amount: plan.price },
              perUse('Extra tickets', Math.max(0, answered + byTeam - plan.tickets), plan.extra),
              perUse('Extra AI interactions', Math.max(0, solved - plan.ai), 1),
            ],
          }))
      );
    },
    tidio: ({ people, answered, byTeam }) => {
      const sizes = [[50, 39], [100, 75], [200, 140], [300, 210], [500, 350], [750, 525], [1000, 700]];
      const size = sizes.find(([limit]) => answered + byTeam <= limit);
      if (!size || people > 10) return { lines: [], quote: 'Past 1,000 conversations or 10 people, Tidio sells its Plus plan, from $300 a month plus usage.' };
      return { lines: [{ label: `${size[0] === 50 ? 'Starter' : 'Growth'} plan with Lyro`, math: `Up to ${whole(size[0])} conversations, by AI or people`, amount: size[1] }] };
    },
  };

  // Both bills for one month. share is the percentage of AI conversations the AI settles without a person.
  function compareBills(tool, { people, answered, share = 0, byTeam = 0 }) {
    const month = { people, answered, byTeam, solved: Math.round((answered * share) / 100) };
    const theirs = BILLS[tool](month);
    const ours = magpieBill(month);
    return { ours: { ...ours, total: total(ours.lines) }, theirs: { ...theirs, total: total(theirs.lines) } };
  }

  function billHtml({ lines, quote, total: sum }, name, most) {
    const list = lines.map(line => `<li><span>${line.label}<small>${line.math}</small></span><b>${money(line.amount)}</b></li>`).join('');
    return `<h3>${name}</h3><p class="sum">${quote ? 'Ask sales' : `${money(sum)}<small>a month</small>`}</p><div class="ui-meter"><i style="width:${quote ? 0 : Math.round((sum / most) * 100)}%"></i></div><ul>${quote ? `<li><span>${quote}</span></li>` : list}</ul>`;
  }

  function verdict({ ours, theirs }, name) {
    if (theirs.quote) return `At this size ${name} gives you a quote, so ask for one and compare it with ${money(ours.total)}.`;
    const gap = Math.abs(theirs.total - ours.total);
    if (!gap) return 'Both cost the same here, so choose by what each one does.';
    return theirs.total > ours.total
      ? `MagpieReply costs ${money(gap)} less a month here.`
      : `${name} costs ${money(gap)} less a month here. If price decides it, ${name} is the better pick at this size.`;
  }

  // The results under the sliders.
  function resultsHtml(tool, name, month) {
    const bills = compareBills(tool, month);
    const most = Math.max(bills.ours.total, bills.theirs.total, 1);
    return `<div class="bills"><div>${billHtml(bills.theirs, name, most)}</div><div class="us">${billHtml(bills.ours, 'MagpieReply', most)}</div></div><p class="verdict">${verdict(bills, name)}</p>`;
  }

  if (typeof module !== 'undefined') {
    module.exports = { compareBills, money, resultsHtml, whole };
    return;
  }

  document.querySelectorAll('[data-bill]').forEach(box => {
    const inputs = [...box.querySelectorAll('input')];
    const results = box.querySelector('[data-results]');
    const update = () => {
      const month = Object.fromEntries(inputs.map(input => [input.name, Number(input.value)]));
      inputs.forEach(input => (box.querySelector(`output[for="${input.id}"]`).textContent = whole(Number(input.value)) + (input.name === 'share' ? '%' : '')));
      results.innerHTML = resultsHtml(box.dataset.bill, box.dataset.name, month);
    };
    inputs.forEach(input => input.addEventListener('input', update));
    // Browsers can put old slider positions back after a reload.
    update();
  });
})();
