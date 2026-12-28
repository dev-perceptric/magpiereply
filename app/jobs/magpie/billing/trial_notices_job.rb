# Emails administrators three days before their trial ends, and again when it has ended (docs/billing.md). Each email goes
# out once per trial, and never to a team that has picked a plan, has a free account or is being deleted.
class Magpie::Billing::TrialNoticesJob < ApplicationJob
  queue_as :scheduled_jobs

  LEAD_TIME = 3.days
  # Trials that ended earlier than this stay as they are, so the first run doesn't write to teams that left long ago.
  OLDEST = 2.days

  def perform
    return unless Magpie::Billing.enabled?

    now = Time.current
    notify(:trial_ending, now..(now + LEAD_TIME))
    notify(:trial_ended, (now - OLDEST)..now)
  end

  private

  def notify(email, trial_ends_at)
    without_plan.where(trial_ends_at: trial_ends_at, "#{email}_notice_at": nil).find_each do |billing|
      next unless claim(billing, email)

      AdministratorNotifications::BillingMailer.with(account: billing.account).public_send(email, billing).deliver_later
    end
  end

  def without_plan
    AccountBilling.where(stripe_subscription_id: nil, exempt: false)
                  .joins(:account)
                  .merge(Account.active)
                  .where("accounts.custom_attributes->>'marked_for_deletion_at' IS NULL")
                  .preload(:account)
  end

  # The lock reads the row again, so two workers can't both send the email, and a plan picked a moment ago stops it.
  def claim(billing, email)
    billing.with_lock do
      next false if billing.stripe_subscription_id.present? || billing.exempt? || billing["#{email}_notice_at"].present?
      next false if billing.trialing? != (email == :trial_ending)

      billing.update!("#{email}_notice_at": Time.current)
    end
  end
end
