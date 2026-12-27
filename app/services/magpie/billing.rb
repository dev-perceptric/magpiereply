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

  # What the agent service enforces for the account. Empty when no plan applies: billing is off or the account is free.
  def self.agent_plan(account)
    billing = account.billing if enabled?
    return { ai_budget_usd: nil, staff_uses: nil } if billing.nil? || billing.exempt?

    Magpie::Billing::Plans.fetch(billing.effective_plan).slice(:ai_budget_usd, :staff_uses)
  end
end
