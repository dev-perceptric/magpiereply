# MagpieReply Cloud billing for an account (docs/billing.md). Every rule here applies only while
# Magpie::Billing.enabled?, so installs without Stripe keys have no trial and no limits.
#
# Accounts made before billing was turned on have no AccountBilling row until
# `rails magpiereply:billing:start_trials` gives them one; until then they stay open without limits.
module AccountBillable
  extend ActiveSupport::Concern

  included do
    has_one :billing, class_name: 'AccountBilling', dependent: :destroy
    has_many :ai_conversation_usages, dependent: :delete_all
    has_many :credit_purchases, dependent: :delete_all

    after_create_commit :start_billing_trial
  end

  def billing_locked?
    Magpie::Billing.enabled? && billing.present? && billing.locked?
  end

  # Teammates are unlimited on every plan, so only the install's own limit applies.
  def usage_limits
    {
      agents: ChatwootApp.max_limit.to_i,
      inboxes: ChatwootApp.max_limit.to_i
    }
  end

  # Whether Magpie may answer this conversation itself. Always, when no plan applies.
  def plan_covers?(conversation)
    !Magpie::Billing.enabled? || billing.nil? || billing.covers?(conversation)
  end

  private

  def start_billing_trial
    return unless Magpie::Billing.enabled?

    create_billing!(trial_ends_at: Magpie::Billing::TRIAL_DAYS.days.from_now)
  end
end
