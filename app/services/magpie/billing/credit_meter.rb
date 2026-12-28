# Uses an account's credits: one for each AI conversation and one for each minute of a phone call, rounded up. Does
# nothing when billing is off.
class Magpie::Billing::CreditMeter
  def initialize(account)
    @billing = account.billing if Magpie::Billing.enabled?
  end

  # One credit covers everything Magpie answers in a conversation for 7 days.
  def count_answer(message)
    use(message.conversation_id, kind: 'chat', amount: 1, at: message.created_at)
  end

  # A finished call has a conversation of its own, so counting it again changes nothing.
  def count_call(conversation, seconds)
    use(conversation.id, kind: 'call', amount: (seconds.to_i / 60.0).ceil, at: Time.current)
  end

  private

  def use(conversation_id, kind:, amount:, at:)
    return if @billing.nil?

    # The lock keeps two answers sent at the same moment from counting twice.
    usage = Conversation.find(conversation_id).with_lock do
      next if AiConversationUsage.covering(conversation_id, at).exists?

      @billing.use_credits(conversation_id: conversation_id, kind: kind, amount: amount, created_at: at)
    end
    return if usage.nil?

    Magpie::Billing::UsageNotice.new(@billing).perform
    # Voice agents only take messages from now on.
    Magpie::Billing::SyncAgentPlanJob.perform_later(@billing.account) if usage.credits.positive? && @billing.out_of_credits?
  end
end
