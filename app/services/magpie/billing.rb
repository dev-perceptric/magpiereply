# MagpieReply Cloud billing through Stripe (docs/billing.md).
#
# Billing is on only when BILLING_STRIPE_SECRET_KEY is set, so self-hosted installs and installs without keys
# behave as before: no trial, no plan limits and no Billing page.
module Magpie::Billing
  TRIAL_DAYS = 14

  def self.enabled?
    ENV.fetch('BILLING_STRIPE_SECRET_KEY', '').present?
  end

  def self.client
    Stripe::StripeClient.new(ENV.fetch('BILLING_STRIPE_SECRET_KEY'))
  end

  def self.webhook_secret
    ENV.fetch('BILLING_STRIPE_WEBHOOK_SECRET', '')
  end

  # What the agent service enforces for the account. No limits when no plan applies: billing is off or the account is
  # free. Every account with billing has voice, because its credits cover the calls.
  def self.agent_plan(account)
    billing = account.billing if enabled?
    plan = { ai_budget_usd: nil, staff_uses: nil, voice: billing.present?, calls_limited_from: nil, calls_limited_until: nil }
    return plan if billing.nil? || billing.exempt?

    from, to = billing.calls_limited_between
    staff_uses = Magpie::Billing::Plans.fetch(billing.effective_plan)[:staff_uses]
    plan.merge(ai_budget_usd: billing.ai_budget_usd, staff_uses: staff_uses, calls_limited_from: from&.iso8601, calls_limited_until: to&.iso8601)
  end
end
