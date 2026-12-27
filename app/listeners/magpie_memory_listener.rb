# Once a chat is resolved, Magpie keeps a few facts about the customer, for teams that turned this on.
class MagpieMemoryListener < BaseListener
  def conversation_resolved(event)
    conversation = extract_conversation_and_account(event)[0]
    return unless conversation.account.magpie_remembers_customers && Magpie::AgentClient.configured?

    Magpie::RememberCustomerJob.perform_later(conversation, event.timestamp)
  end
end
