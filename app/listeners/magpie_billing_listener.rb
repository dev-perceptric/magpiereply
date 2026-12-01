# Counts AI conversations: the first reply Magpie sends itself in a conversation (Auto mode) records the
# conversation once. Drafts a teammate sends are the teammate's replies and don't count.
class MagpieBillingListener < BaseListener
  def message_created(event)
    message = extract_message_and_account(event)[0]
    return unless Magpie::Billing.enabled? && magpie_reply?(message)

    usage = AiConversationUsage.create_or_find_by!(conversation_id: message.conversation_id) do |new_usage|
      new_usage.account_id = message.account_id
    end
    Magpie::Billing::ReportAiConversationJob.perform_later(usage.id) if usage.previously_new_record?
  end

  private

  def magpie_reply?(message)
    message.outgoing? && !message.private? && message.sender_type == 'AgentBot' &&
      message.sender&.name == Magpie::AiAgent::BOT_NAME
  end
end
