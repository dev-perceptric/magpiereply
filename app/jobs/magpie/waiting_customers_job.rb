# Hands a chat to the team when a customer has waited too long for Magpie. It catches a lost webhook and an outage of
# the agent service, which nothing inside that service could notice.
class Magpie::WaitingCustomersJob < ApplicationJob
  queue_as :scheduled_jobs

  WAIT = 10.minutes
  # Older chats stay as they are, so the first run doesn't bring back weeks of them at once.
  OLDEST = 3.days
  LIMIT = 200

  def perform
    waiting_conversations.each do |conversation|
      hand_over(conversation) if waits_for_reply?(conversation)
    rescue StandardError => e
      # One broken chat shouldn't keep the others waiting.
      ChatwootExceptionTracker.new(e, account: conversation.account).capture_exception
    end
  end

  private

  def waiting_conversations
    Conversation.pending
                .joins(inbox: { agent_bot_inbox: :agent_bot })
                .merge(AgentBotInbox.active)
                .where(agent_bots: { name: Magpie::AiAgent::BOT_NAME }, waiting_since: OLDEST.ago..WAIT.ago)
                .includes(:account)
                .order(:waiting_since)
                .limit(LIMIT)
  end

  def waits_for_reply?(conversation)
    conversation.messages.where(private: false, message_type: [:incoming, :outgoing]).last&.incoming?
  end

  def hand_over(conversation)
    return unless conversation.bot_handoff!

    note = I18n.t('magpie.ai_agent.no_answer_note', minutes: WAIT.in_minutes.to_i, locale: conversation.account.locale)
    Messages::MessageBuilder.new(nil, conversation, { content: note, private: true }).perform
  end
end
