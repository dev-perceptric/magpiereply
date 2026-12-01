# The paid plans on magpiereply.com/pricing. Stripe prices are found by lookup key, so the same code works with the
# test and live catalogs (docs/billing.md lists every product and price).
#
# Each subscription has up to three items: the plan itself, extra seats (quantity) and AI conversations, a metered
# price whose first tier (the plan's included conversations) costs nothing.
module Magpie::Billing::Plans
  INTERVALS = %w[month year].freeze

  # Prices in US dollars, for display. They must match the Stripe catalog: yearly is 10% off twelve months.
  PLANS = {
    'starter' => { seats: 3, ai_conversations: 300, price: { 'month' => 49, 'year' => 528 } },
    'growth' => { seats: 10, ai_conversations: 1000, price: { 'month' => 149, 'year' => 1608 } }
  }.freeze
  EXTRA_SEAT_PRICE = { 'month' => 15, 'year' => 162 }.freeze
  AI_CONVERSATION_OVERAGE_PRICE = 0.10

  # The plan a trial runs on.
  TRIAL_PLAN = 'starter'.freeze

  AI_CONVERSATION_METER = 'magpiereply_ai_conversation'.freeze

  def self.names
    PLANS.keys
  end

  def self.fetch(name)
    PLANS.fetch(name)
  end

  def self.plan_lookup_key(plan, interval)
    "magpiereply_#{plan}_#{interval}ly"
  end

  def self.seat_lookup_key(interval)
    "magpiereply_extra_seat_#{interval}ly"
  end

  def self.ai_conversation_lookup_key(plan, interval)
    "magpiereply_#{plan}_ai_conversations_#{interval}ly"
  end

  # Included AI conversations for one billing period: a yearly plan includes twelve months' worth.
  def self.included_ai_conversations(plan, interval)
    monthly = fetch(plan)[:ai_conversations]
    interval == 'year' ? monthly * 12 : monthly
  end

  # The subscription items for the plan, extra seats and AI conversations, told apart by their prices' lookup keys.
  def self.plan_item(items)
    items.find { |item| from_lookup_key(item.price.lookup_key) }
  end

  def self.seat_item(items)
    items.find { |item| INTERVALS.map { |interval| seat_lookup_key(interval) }.include?(item.price.lookup_key) }
  end

  def self.ai_conversation_item(items)
    keys = names.product(INTERVALS).map { |plan, interval| ai_conversation_lookup_key(plan, interval) }
    items.find { |item| keys.include?(item.price.lookup_key) }
  end

  # Reads the plan and interval back from a Stripe price lookup key; nil for seat and AI conversation prices.
  def self.from_lookup_key(lookup_key)
    names.product(INTERVALS).find { |plan, interval| plan_lookup_key(plan, interval) == lookup_key }
  end
end
