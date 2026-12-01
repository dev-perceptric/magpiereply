# Copies a Stripe subscription onto the account's AccountBilling. Always reads the subscription fresh from Stripe,
# so webhooks that arrive late or out of order still leave the latest state.
class Magpie::Billing::SubscriptionSync
  def initialize(client: Magpie::Billing.client)
    @client = client
  end

  def sync(subscription_id)
    subscription = @client.v1.subscriptions.retrieve(subscription_id)
    billing = find_billing(subscription)
    return if billing.nil?

    billing.update!(attributes_for(subscription))
    billing
  end

  private

  def find_billing(subscription)
    account_id = subscription.metadata['account_id']
    billing = AccountBilling.find_by(account_id: account_id) if account_id.present?
    billing || AccountBilling.find_by(stripe_customer_id: subscription.customer)
  end

  def attributes_for(subscription)
    items = subscription.items.data
    plan_item = Magpie::Billing::Plans.plan_item(items)
    plan, interval = Magpie::Billing::Plans.from_lookup_key(plan_item&.price&.lookup_key)
    seat_item = Magpie::Billing::Plans.seat_item(items)

    {
      stripe_customer_id: subscription.customer,
      stripe_subscription_id: subscription.id,
      subscription_status: subscription.status,
      plan: plan,
      interval: interval,
      extra_seats: seat_item&.quantity || 0,
      current_period_start: timestamp(plan_item&.current_period_start),
      current_period_end: timestamp(plan_item&.current_period_end),
      cancel_at_period_end: subscription.cancel_at_period_end
    }
  end

  def timestamp(seconds)
    Time.zone.at(seconds) if seconds.present?
  end
end
