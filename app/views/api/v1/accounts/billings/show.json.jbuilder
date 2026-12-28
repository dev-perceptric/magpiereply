json.state @billing.state
json.trial_ends_at @billing.trial_ends_at&.to_i
json.first_charge_at @billing.first_charge_at&.to_i
json.plan @billing.effective_plan
json.interval @billing.effective_interval
json.subscription_status @billing.subscription_status
json.current_period_end @billing.current_period_end&.to_i
json.cancel_at_period_end @billing.cancel_at_period_end
json.has_customer @billing.stripe_customer_id.present?
json.credits do
  # What the plan gives each month. No limit on a free account.
  json.limit @billing.credit_limit
  json.used @billing.credits_used
  json.left @billing.credits_left
  json.bought @billing.bought_credits
  json.chats @billing.credits_used('chat')
  json.call_minutes @billing.credits_used('call')
  json.resets_at @billing.usage_period_end.to_i
end
json.credit_pack Magpie::Billing::Plans::CREDIT_PACK.slice(:credits, :price)
json.plans Magpie::Billing::Plans::PLANS do |name, plan|
  json.name name
  json.credits plan[:credits]
  json.staff_uses plan[:staff_uses]
  json.price plan[:price]
end
