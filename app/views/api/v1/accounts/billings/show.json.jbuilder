json.state @billing.state
json.trial_ends_at @billing.trial_ends_at&.to_i
json.plan @billing.effective_plan
json.interval @billing.effective_interval
json.subscription_status @billing.subscription_status
json.current_period_end @billing.current_period_end&.to_i
json.cancel_at_period_end @billing.cancel_at_period_end
json.has_customer @billing.stripe_customer_id.present?
json.seats do
  json.limit @billing.seat_limit
  json.extra @billing.extra_seats
  json.used @billing.account.account_users.count
end
json.ai_conversations do
  json.included @billing.included_ai_conversations
  json.used @billing.ai_conversations_used
end
json.plans Magpie::Billing::Plans::PLANS do |name, plan|
  json.name name
  json.seats plan[:seats]
  json.ai_conversations plan[:ai_conversations]
  json.price plan[:price]
end
json.extra_seat_price Magpie::Billing::Plans::EXTRA_SEAT_PRICE
json.ai_conversation_overage_price Magpie::Billing::Plans::AI_CONVERSATION_OVERAGE_PRICE
