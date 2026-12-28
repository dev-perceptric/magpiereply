# Stripe events for MagpieReply Cloud billing. Checks the signature, then hands the subscription or the
# payment for credits to a job that reads it fresh from Stripe.
class Webhooks::MagpieBillingController < ActionController::API
  SUBSCRIPTION_EVENTS = %w[
    customer.subscription.created
    customer.subscription.updated
    customer.subscription.deleted
    customer.subscription.paused
    customer.subscription.resumed
  ].freeze
  PAYMENT_EVENTS = %w[checkout.session.completed checkout.session.async_payment_succeeded].freeze

  def events
    return head :not_found unless Magpie::Billing.enabled? && Magpie::Billing.webhook_secret.present?

    event = Stripe::Webhook.construct_event(request.raw_post, request.headers['Stripe-Signature'], Magpie::Billing.webhook_secret)
    subscription_id = subscription_id_for(event)
    Magpie::Billing::SubscriptionSyncJob.perform_later(subscription_id) if subscription_id.present?
    Magpie::Billing::CreditPurchaseSyncJob.perform_later(event.data.object.id) if payment?(event)
    head :ok
  rescue JSON::ParserError, Stripe::SignatureVerificationError
    head :bad_request
  end

  private

  # A payment for credits. A bank payment can clear days after Checkout, with an event of its own.
  def payment?(event)
    PAYMENT_EVENTS.include?(event.type) && event.data.object.mode == 'payment'
  end

  def subscription_id_for(event)
    object = event.data.object
    return object.id if SUBSCRIPTION_EVENTS.include?(event.type)
    return object.subscription if event.type == 'checkout.session.completed'

    nil
  end
end
