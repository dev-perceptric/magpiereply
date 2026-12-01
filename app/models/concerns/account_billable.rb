# MagpieReply Cloud billing for an account (docs/billing.md). Every rule here applies only while
# Magpie::Billing.enabled?, so installs without Stripe keys keep Chatwoot's behavior.
#
# Accounts made before billing was turned on have no AccountBilling row until
# `rails magpiereply:billing:start_trials` gives them one; until then they stay open with the default limits.
module AccountBillable
  extend ActiveSupport::Concern

  included do
    has_one :billing, class_name: 'AccountBilling', dependent: :destroy
    has_many :ai_conversation_usages, dependent: :delete_all

    after_create_commit :start_billing_trial
  end

  def billing_locked?
    Magpie::Billing.enabled? && billing.present? && billing.locked?
  end

  # Agents are capped at the plan's seats; without billing, at the install's limit as in Chatwoot.
  def usage_limits
    {
      agents: billing_seat_limit || ChatwootApp.max_limit.to_i,
      inboxes: ChatwootApp.max_limit.to_i
    }
  end

  def billing_seat_limit
    return unless Magpie::Billing.enabled? && billing.present?

    billing.seat_limit
  end

  private

  def start_billing_trial
    return unless Magpie::Billing.enabled?

    create_billing!(trial_ends_at: Magpie::Billing::TRIAL_DAYS.days.from_now)
  end
end
