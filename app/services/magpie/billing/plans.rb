# The paid plans on magpiereply.com/pricing: one fixed price a month, unlimited teammates, every feature and a set
# number of credits. One credit is one AI conversation or one minute on the phone. Stripe prices are found by lookup
# key, so the same code works with the test and live catalogs (docs/billing.md lists every product and price).
module Magpie::Billing::Plans
  INTERVALS = %w[month year].freeze

  # Smallest first. Prices are in US dollars, for display, and must match the Stripe catalog: yearly is 10% off twelve
  # months. The other numbers are per month, on yearly plans too:
  # - credits: AI conversations and call minutes together
  # - staff_uses: presses of Magpie's help for staff
  # - ai_budget_usd: the most Magpie's AI work may cost us, so heavy use can't cost more than the plan earns
  PLANS = {
    'starter' => { credits: 300, staff_uses: 300, ai_budget_usd: 40, price: { 'month' => 49, 'year' => 528 } },
    'growth' => { credits: 1000, staff_uses: 1000, ai_budget_usd: 120, price: { 'month' => 149, 'year' => 1608 } },
    'business' => { credits: 3000, staff_uses: 3000, ai_budget_usd: 360, price: { 'month' => 399, 'year' => 4308 } }
  }.freeze

  # The plan a trial runs on.
  TRIAL_PLAN = 'starter'.freeze

  # Extra credits a team can buy when it wants to. Each one also lets Magpie's AI work cost us a little more.
  CREDIT_PACK = { credits: 100, price: 20, lookup_key: 'magpiereply_credits_100' }.freeze
  AI_BUDGET_PER_BOUGHT_CREDIT = 0.12

  def self.names
    PLANS.keys
  end

  def self.fetch(name)
    PLANS.fetch(name)
  end

  def self.largest?(name)
    names.last == name
  end

  def self.lookup_key(plan, interval)
    "magpiereply_#{plan}_#{interval}ly"
  end

  # The subscription item that holds the plan.
  def self.plan_item(items)
    items.find { |item| from_lookup_key(item.price.lookup_key) }
  end

  # Reads the plan and interval back from a Stripe price lookup key; nil for any other price.
  def self.from_lookup_key(lookup_key)
    names.product(INTERVALS).find { |plan, interval| lookup_key(plan, interval) == lookup_key }
  end
end
