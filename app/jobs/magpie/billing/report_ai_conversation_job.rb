# Sends one AI conversation to the Stripe meter behind the plan's AI conversation price. The identifier makes
# Stripe drop repeats, so a retried job never bills a conversation twice. Conversations during the trial have no
# subscription to bill and stay local only.
class Magpie::Billing::ReportAiConversationJob < ApplicationJob
  queue_as :low
  retry_on Stripe::APIConnectionError, Stripe::RateLimitError, Stripe::APIError, wait: :polynomially_longer, attempts: 10

  def perform(usage_id)
    usage = AiConversationUsage.find(usage_id)
    billing = usage.account.billing
    return unless billing&.subscribed?

    Magpie::Billing.client.v1.billing.meter_events.create(
      {
        event_name: Magpie::Billing::Plans::AI_CONVERSATION_METER,
        identifier: "ai-conversation-#{usage.conversation_id}",
        timestamp: usage.created_at.to_i,
        payload: { stripe_customer_id: billing.stripe_customer_id, value: '1' }
      }
    )
    usage.update!(reported_at: Time.current)
  end
end
