# == Schema Information
#
# Table name: account_billings
#
#  id                     :bigint           not null, primary key
#  cancel_at_period_end   :boolean          default(FALSE), not null
#  current_period_end     :datetime
#  current_period_start   :datetime
#  exempt                 :boolean          default(FALSE), not null
#  interval               :string
#  plan                   :string
#  subscription_status    :string
#  trial_ends_at          :datetime
#  usage_notice_at        :datetime
#  usage_notice_percent   :integer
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

  # A new plan has its own limit to warn about.
  before_update :forget_usage_notice, if: :plan_changed?
  after_commit :sync_agent_plan, on: [:create, :update], if: :agent_plan_changed?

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
    (plan if subscribed?) || Magpie::Billing::Plans::TRIAL_PLAN
  end

  def effective_interval
    subscribed? ? interval : 'month'
  end

  # AI conversations a month; nil means no limit.
  def ai_conversation_limit
    return if exempt?

    Magpie::Billing::Plans.fetch(effective_plan)[:ai_conversations]
  end

  # A conversation Magpie already answered this week stays covered, even once the month's amount is used up.
  def covers?(conversation)
    ai_conversation_limit.nil? || AiConversationUsage.covering(conversation.id).exists? || ai_conversations_used < ai_conversation_limit
  end

  def ai_conversations_used
    AiConversationUsage.where(account_id: account_id).where(created_at: usage_period_start..).count
  end

  # AI conversations start again every month, counted from the day the subscription's period (or the trial) began. A
  # yearly plan starts again every month too.
  def usage_period_start
    usage_anchor.advance(months: months_since_anchor)
  end

  def usage_period_end
    usage_anchor.advance(months: months_since_anchor + 1)
  end

  private

  def usage_anchor
    (current_period_start if subscribed?) || created_at
  end

  def months_since_anchor
    now = Time.current
    months = ((now.year - usage_anchor.year) * 12) + now.month - usage_anchor.month
    months -= 1 if usage_anchor.advance(months: months) > now
    [months, 0].max
  end

  def forget_usage_notice
    self.usage_notice_percent = nil
    self.usage_notice_at = nil
  end

  def agent_plan_changed?
    previously_new_record? || saved_change_to_plan? || saved_change_to_subscription_status? || saved_change_to_exempt?
  end

  def sync_agent_plan
    Magpie::Billing::SyncAgentPlanJob.perform_later(account)
  end
end
