# Ends an account's Stripe subscription right away, before the account is deleted. Nobody could stop it afterwards: the
# link to the Stripe customer goes with the account.
class Magpie::Billing::SubscriptionCancellation
  ENDED_STATUSES = %w[canceled incomplete_expired].freeze

  def initialize(account:)
    @subscription_id = account.billing&.stripe_subscription_id
  end

  def perform
    return if @subscription_id.blank? || !Magpie::Billing.enabled?

    client = Magpie::Billing.client
    # The delete job can run again after this step.
    status = client.v1.subscriptions.retrieve(@subscription_id).status
    client.v1.subscriptions.cancel(@subscription_id) unless ENDED_STATUSES.include?(status)
  end
end
