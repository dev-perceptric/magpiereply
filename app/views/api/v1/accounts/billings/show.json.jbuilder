json.state @billing.state
json.trial_ends_at @billing.trial_ends_at&.to_i
json.plan @billing.effective_plan
json.interval @billing.effective_interval
json.subscription_status @billing.subscription_status
json.current_period_end @billing.current_period_end&.to_i
json.cancel_at_period_end @billing.cancel_at_period_end
json.has_customer @billing.stripe_customer_id.present?
json.ai_conversations do
  # No limit on a free account.
  json.limit @billing.ai_conversation_limit
  json.used @billing.ai_conversations_used
  json.resets_at @billing.usage_period_end.to_i
end
json.plans Magpie::Billing::Plans::PLANS do |name, plan|
  json.name name
  json.ai_conversations plan[:ai_conversations]
  json.staff_uses plan[:staff_uses]
  json.price plan[:price]
end
