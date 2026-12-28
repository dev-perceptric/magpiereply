class Magpie::Billing::CreditPurchaseSyncJob < ApplicationJob
  queue_as :default
  retry_on Stripe::APIConnectionError, Stripe::RateLimitError, Stripe::APIError, wait: :polynomially_longer, attempts: 5

  def perform(session_id)
    Magpie::Billing::CreditPurchaseSync.new.sync(session_id)
  end
end
