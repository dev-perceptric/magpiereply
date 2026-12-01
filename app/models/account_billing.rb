# == Schema Information
#
# Table name: account_billings
#
#  id                     :bigint           not null, primary key
#  cancel_at_period_end   :boolean          default(FALSE), not null
#  current_period_end     :datetime
#  current_period_start   :datetime
#  exempt                 :boolean          default(FALSE), not null
#  extra_seats            :integer          default(0), not null
#  interval               :string
#  plan                   :string
#  seat_limit_override    :integer
#  subscription_status    :string
#  trial_ends_at          :datetime
#  created_at             :datetime         not null
#  updated_at             :datetime         not null
#  account_id             :bigint           not null
#  stripe_customer_id     :string
#  stripe_subscription_id :string
#
# Indexes
#
#  index_account_billings_on_account_id          (account_id) UNIQUE
#  index_account_billings_on_stripe_customer_id  (stripe_customer_id) UNIQUE
#
# One per account on MagpieReply Cloud: the trial, the Stripe subscription it turned into and what it allows.
# Stripe is the source of truth for everything subscription_*; Magpie::Billing::SubscriptionSync copies it here
# from webhooks.
class AccountBilling < ApplicationRecord
  # Stripe subscription statuses that keep the app open. past_due stays open while Stripe retries the card.
  OPEN_STATUSES = %w[active trialing past_due].freeze

  belongs_to :account

  validates :account_id, uniqueness: true
  validates :plan, inclusion: { in: Magpie::Billing::Plans.names }, allow_nil: true
  validates :interval, inclusion: { in: Magpie::Billing::Plans::INTERVALS }, allow_nil: true
  validates :extra_seats, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :seat_limit_override, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true

  def subscribed?
    stripe_subscription_id.present? && OPEN_STATUSES.include?(subscription_status)
  end

  def trialing?
    !subscribed? && trial_ends_at.present? && trial_ends_at.future?
  end

  # A locked account keeps receiving customer messages, but people can't use the app and bots stop until an
  # administrator picks a plan.
  def locked?
    !exempt? && !subscribed? && !trialing?
  end

  def state
    return 'exempt' if exempt?
    return 'subscribed' if subscribed?

    trialing? ? 'trialing' : 'locked'
  end

  def effective_plan
    subscribed? ? plan : Magpie::Billing::Plans::TRIAL_PLAN
  end

  def effective_interval
    subscribed? ? interval : 'month'
  end

  def seat_limit
    return seat_limit_override if seat_limit_override.present?

    Magpie::Billing::Plans.fetch(effective_plan)[:seats] + (subscribed? ? extra_seats : 0)
  end

  def included_ai_conversations
    Magpie::Billing::Plans.included_ai_conversations(effective_plan, effective_interval)
  end

  # Start of the period that AI conversations count toward: the subscription's period, or the trial.
  def usage_period_start
    return current_period_start if subscribed? && current_period_start.present?

    created_at
  end

  def ai_conversations_used
    AiConversationUsage.where(account_id: account_id).where(created_at: usage_period_start..).count
  end
end
