# Copies a Stripe subscription onto the account's AccountBilling. Always reads the subscription fresh from Stripe,
# so webhooks that arrive late or out of order still leave the latest state.
class Magpie::Billing::SubscriptionSync
  def initialize(client: Magpie::Billing.client)
    @client = client
  end

  def sync(subscription_id)
    subscription = @client.v1.subscriptions.retrieve(subscription_id)
    billing = find_billing(subscription)
    return if billing.nil? || replaced?(billing, subscription)

    billing.update!(attributes_for(subscription))
    billing
  end

  private

  # Two open Checkout tabs can start two subscriptions. When the spare one is canceled, or an old one changes, the team
  # keeps the one that's still open.
  def replaced?(billing, subscription)
    billing.subscribed? && billing.stripe_subscription_id != subscription.id && AccountBilling::OPEN_STATUSES.exclude?(subscription.status)
  end

  def find_billing(subscription)
    account_id = subscription.metadata['account_id']
    billing = AccountBilling.find_by(account_id: account_id) if account_id.present?
    billing || AccountBilling.find_by(stripe_customer_id: subscription.customer)
  end

  def attributes_for(subscription)
    plan_item = Magpie::Billing::Plans.plan_item(subscription.items.data)
    plan, interval = Magpie::Billing::Plans.from_lookup_key(plan_item&.price&.lookup_key)

    {
      stripe_customer_id: subscription.customer,
      stripe_subscription_id: subscription.id,
      subscription_status: subscription.status,
      plan: plan,
      interval: interval,
      current_period_start: timestamp(plan_item&.current_period_start),
      current_period_end: timestamp(plan_item&.current_period_end),
      cancel_at_period_end: subscription.cancel_at_period_end
    }
  end

  def timestamp(seconds)
    Time.zone.at(seconds) if seconds.present?
  end
end
