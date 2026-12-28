# Emails administrators once when a team has used 80% of its credits, and once at 100%. Credits it bought count too.
class Magpie::Billing::UsageNotice
  WARNING_PERCENT = 80
  LIMIT_PERCENT = 100

  def initialize(billing)
    @billing = billing
  end

  def perform
    return if @billing.credit_limit.nil?

    percent = reached_percent
    return unless percent && claim(percent)

    AdministratorNotifications::BillingMailer.with(account: @billing.account).credits_used(@billing, percent).deliver_later
  end

  private

  def reached_percent
    used = @billing.credits_used
    total = used + @billing.credits_left
    [LIMIT_PERCENT, WARNING_PERCENT].find { |percent| used * 100 >= total * percent }
  end

  # The lock lets one of several answers sent at the same moment send the email.
  def claim(percent)
    @billing.with_lock do
      next false if already_sent?(percent)

      @billing.update!(usage_notice_percent: percent, usage_notice_at: Time.current)
    end
  end

  def already_sent?(percent)
    @billing.usage_notice_at.present? && @billing.usage_notice_at >= @billing.usage_period_start && @billing.usage_notice_percent >= percent
  end
end
