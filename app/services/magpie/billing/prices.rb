# Looks up a plan's Stripe price by lookup key (Magpie::Billing::Plans).
class Magpie::Billing::Prices
  class MissingPrice < StandardError; end

  def initialize(client: Magpie::Billing.client)
    @client = client
  end

  def plan(plan, interval)
    lookup_key = Magpie::Billing::Plans.lookup_key(plan, interval)
    price = @client.v1.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 }).data.first
    raise MissingPrice, "No active Stripe price with lookup key #{lookup_key}" if price.blank?

    price.id
  end
end
