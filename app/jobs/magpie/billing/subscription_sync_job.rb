class Magpie::Billing::SubscriptionSyncJob < ApplicationJob
  queue_as :default
  retry_on Stripe::APIConnectionError, Stripe::RateLimitError, Stripe::APIError, wait: :polynomially_longer, attempts: 5

  def perform(subscription_id)
    Magpie::Billing::SubscriptionSync.new.sync(subscription_id)
  end
end
