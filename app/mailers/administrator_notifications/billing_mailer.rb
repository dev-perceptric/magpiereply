class AdministratorNotifications::BillingMailer < AdministratorNotifications::BaseMailer
  # percent is 80 or 100, the share of the month's AI conversations the team has used.
  def ai_conversations_used(billing, percent)
    meta = {
      'account_name' => billing.account.name,
      'used' => billing.ai_conversations_used.to_fs(:delimited),
      'limit' => billing.ai_conversation_limit.to_fs(:delimited),
      'resets_on' => I18n.l(billing.usage_period_end.to_date, format: :long),
      'reached' => percent >= Magpie::Billing::UsageNotice::LIMIT_PERCENT,
      'trialing' => billing.trialing?,
      'largest_plan' => Magpie::Billing::Plans.largest?(billing.effective_plan)
    }
    subject = I18n.t("magpie.billing.usage_email.#{meta['reached'] ? 'reached' : 'warning'}")

    send_notification(subject, action_url: settings_url('billing'), meta: meta)
  end
end
