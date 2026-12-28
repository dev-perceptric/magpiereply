# == Schema Information
#
# Table name: account_billings
#
#  id                     :bigint           not null, primary key
#  bought_credits         :integer          default(0), not null
#  cancel_at_period_end   :boolean          default(FALSE), not null
#  current_period_end     :datetime
#  current_period_start   :datetime
#  exempt                 :boolean          default(FALSE), not null
#  interval               :string
#  plan                   :string
#  subscription_status    :string
#  trial_ended_notice_at  :datetime
#  trial_ending_notice_at :datetime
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

  # Stripe wants a trial's end at least 48 hours after Checkout opens, so a plan picked later than that gets a little longer.
  MIN_FREE_TIME = 49.hours

  belongs_to :account

  validates :account_id, uniqueness: true
  validates :plan, inclusion: { in: Magpie::Billing::Plans.names }, allow_nil: true
  validates :interval, inclusion: { in: Magpie::Billing::Plans::INTERVALS }, allow_nil: true

  validates :bought_credits, numericality: { greater_than_or_equal_to: 0 }

  # A new plan, or more credits, has its own limit to warn about.
  before_update :forget_usage_notice, if: -> { plan_changed? || added?(bought_credits_change) }
  # A longer trial has a new end to write about. Saving the same day again in Super Admin doesn't.
  before_update :forget_trial_notices, if: :trial_extended?
  after_commit :sync_agent_plan, on: [:create, :update], if: :agent_plan_changed?

  def subscribed?
    stripe_subscription_id.present? && OPEN_STATUSES.include?(subscription_status)
  end

  def trialing?
    !subscribed? && trial_ends_at.present? && trial_ends_at.future?
  end

  # The team picked a plan during its trial, and Stripe takes the first payment when the free days end.
  def before_first_charge?
    subscribed? && subscription_status == 'trialing'
  end

  # When the first payment would be due if the team picked a plan now. nil means right away: the trial is over, or this
  # wouldn't be the team's first subscription.
  def first_charge_at
    return if stripe_subscription_id.present? || !trialing?

    [trial_ends_at, MIN_FREE_TIME.from_now].max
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

  # Credits the plan gives each month; nil means no limit.
  def credit_limit
    return if exempt?

    Magpie::Billing::Plans.fetch(effective_plan)[:credits]
  end

  # Credits used this month, or only those for one kind of conversation.
  def credits_used(kind = nil)
    usages = month_usages
    usages = usages.where(kind: kind) if kind
    usages.sum(:credits)
  end

  # What's left of the month's credits, plus the ones the team bought. nil means no limit.
  def credits_left
    plan_credits_left + bought_credits if credit_limit
  end

  def out_of_credits?
    credits_left&.zero? || false
  end

  # Uses the month's credits first, then bought ones. Never more than there are: a call that runs past the last credit
  # is finished for free, so nobody owes anything.
  def use_credits(amount:, **usage)
    with_lock do
      from_plan = credit_limit ? [amount, plan_credits_left].min : amount
      from_bought = [amount - from_plan, bought_credits].min
      update!(bought_credits: bought_credits - from_bought) if from_bought.positive?
      account.ai_conversation_usages.create!(credits: from_plan + from_bought, bought_credits: from_bought, **usage)
    end
  end

  # A conversation Magpie already answered this week stays covered, even once the credits are used up.
  def covers?(conversation)
    !out_of_credits? || AiConversationUsage.covering(conversation.id).exists?
  end

  # When voice agents only take messages: while the credits are used up, and after a trial. The end is missing when
  # only an administrator can end it.
  def calls_limited_between
    return [trial_ends_at, nil] if trialing? && !out_of_credits?
    return [nil, nil] unless locked? || out_of_credits?

    [Time.current, (usage_period_end if subscribed?)]
  end

  # The most Magpie's AI work may cost us this month. Bought credits raise it, so they can all be used.
  def ai_budget_usd
    bought = bought_credits + month_usages.sum(:bought_credits)
    (Magpie::Billing::Plans.fetch(effective_plan)[:ai_budget_usd] + (bought * Magpie::Billing::Plans::AI_BUDGET_PER_BOUGHT_CREDIT)).round(2)
  end

  # Credits start again every month, counted from the day the subscription's period (or the trial) began. A
  # yearly plan starts again every month too. Until the first payment, the plan's credits include what the trial used,
  # so picking a plan early never gives the same credits twice.
  def usage_period_start
    usage_anchor.advance(months: months_since_anchor)
  end

  def usage_period_end
    month_end = usage_anchor.advance(months: months_since_anchor + 1)
    before_first_charge? ? [month_end, current_period_end].compact.min : month_end
  end

  private

  def month_usages
    AiConversationUsage.where(account_id: account_id, created_at: usage_period_start..)
  end

  def plan_credits_left
    [credit_limit - month_usages.sum(:credits) + month_usages.sum(:bought_credits), 0].max
  end

  def added?(change)
    change.present? && change.last > change.first
  end

  def usage_anchor
    (current_period_start if subscribed? && !before_first_charge?) || created_at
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

  def trial_extended?
    trial_ends_at_changed? && trial_ends_at.present? && (trial_ends_at_was.nil? || trial_ends_at.to_date > trial_ends_at_was.to_date)
  end

  def forget_trial_notices
    self.trial_ending_notice_at = nil
    self.trial_ended_notice_at = nil
  end

  def agent_plan_changed?
    previously_new_record? || added?(saved_change_to_bought_credits) ||
      saved_changes.keys.intersect?(%w[plan subscription_status exempt trial_ends_at current_period_start])
  end

  def sync_agent_plan
    Magpie::Billing::SyncAgentPlanJob.perform_later(account)
  end
end
