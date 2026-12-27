# Counts AI conversations: the ones Magpie answered itself. Magpie marks its answers (agent/src/chatwoot.ts), so handing
# over, closing a quiet chat and drafts a teammate sends don't count.
class MagpieBillingListener < BaseListener
  def message_created(event)
    message = extract_message_and_account(event)[0]
    billing = message.account.billing if Magpie::Billing.enabled?
    return unless billing && magpie_answer?(message)

    Magpie::Billing::UsageNotice.new(billing).perform if AiConversationUsage.record(message)
  end

  private

  def magpie_answer?(message)
    message.outgoing? && !message.private? && message.content_attributes['magpie_answer'].present? &&
      Magpie::AiAgent.bot_of?(message.account, message.sender)
  end
end
