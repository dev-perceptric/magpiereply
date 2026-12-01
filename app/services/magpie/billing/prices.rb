# Looks up Stripe prices by lookup key (Magpie::Billing::Plans) and builds the items for one plan.
class Magpie::Billing::Prices
  class MissingPrice < StandardError; end

  def initialize(client: Magpie::Billing.client)
    @client = client
  end

  def plan(plan, interval)
    find(Magpie::Billing::Plans.plan_lookup_key(plan, interval))
  end

  def ai_conversations(plan, interval)
    find(Magpie::Billing::Plans.ai_conversation_lookup_key(plan, interval))
  end

  def seat(interval)
    find(Magpie::Billing::Plans.seat_lookup_key(interval))
  end

  private

  def find(lookup_key)
    price = @client.v1.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 }).data.first
    raise MissingPrice, "No active Stripe price with lookup key #{lookup_key}" if price.blank?

    price.id
  end
end
