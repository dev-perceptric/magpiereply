# Uses a credit for each AI conversation: one Magpie answered itself. Magpie marks its answers (agent/src/chatwoot.ts), so handing
# over, closing a quiet chat and drafts a teammate sends don't count. Phone calls are counted by Magpie::VoiceCallRecorder.
class MagpieBillingListener < BaseListener
  def message_created(event)
    message = extract_message_and_account(event)[0]
    Magpie::Billing::CreditMeter.new(message.account).count_answer(message) if Magpie::Billing.enabled? && magpie_answer?(message)
  end

  private

  def magpie_answer?(message)
    message.outgoing? && !message.private? && message.content_attributes['magpie_answer'].present? &&
      Magpie::AiAgent.bot_of?(message.account, message.sender)
  end
end
