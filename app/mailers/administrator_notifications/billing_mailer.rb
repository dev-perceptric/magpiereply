class AdministratorNotifications::BillingMailer < AdministratorNotifications::BaseMailer
  # percent is 80 or 100, the share of its credits the team has used.
  def credits_used(billing, percent)
    meta = {
      'account_name' => billing.account.name,
      'used' => billing.credits_used.to_fs(:delimited),
      'total' => (billing.credits_used + billing.credits_left).to_fs(:delimited),
      'limit' => billing.credit_limit.to_fs(:delimited),
      'resets_on' => I18n.l(billing.usage_period_end.to_date, format: :long),
      'reached' => percent >= Magpie::Billing::UsageNotice::LIMIT_PERCENT,
      'trialing' => billing.trialing?,
      'largest_plan' => Magpie::Billing::Plans.largest?(billing.effective_plan)
    }
    subject = I18n.t("magpie.billing.usage_email.#{meta['reached'] ? 'reached' : 'warning'}")

    send_notification(subject, action_url: settings_url('billing'), meta: meta)
  end

  def trial_ending(billing)
    days_left = ((billing.trial_ends_at - Time.current) / 1.day).ceil.clamp(1..)
    subject = I18n.t('magpie.billing.trial_email.ending', count: days_left)

    send_notification(subject, action_url: settings_url('billing'), meta: trial_meta(billing))
  end

  def trial_ended(billing)
    send_notification(I18n.t('magpie.billing.trial_email.ended'), action_url: settings_url('billing'), meta: trial_meta(billing))
  end

  private

  def trial_meta(billing)
    { 'account_name' => billing.account.name, 'ends_on' => I18n.l(billing.trial_ends_at.to_date, format: :long) }
  end
end
