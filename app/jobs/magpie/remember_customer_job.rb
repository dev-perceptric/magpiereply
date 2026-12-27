# Reads a finished chat for a few facts worth keeping about the customer.
class Magpie::RememberCustomerJob < ApplicationJob
  queue_as :low
  discard_on ActiveJob::DeserializationError
  # Nobody waits for this, so a chat Magpie can't read now is left out.
  discard_on(Magpie::AgentClient::Error) { |_job, error| Rails.logger.info("Magpie didn't remember a chat: #{error.message}") }

  def perform(conversation, resolved_at)
    account = conversation.account
    contact = conversation.contact
    return if !account.magpie_remembers_customers || contact.nil? || contact.blocked?

    history = Magpie::ChatText.new(conversation, since: last_read_at(conversation, resolved_at)).history
    return if history.none? { |message| message[:role] == 'customer' }

    known = contact.magpie_memories.newest.map { |memory| memory.slice(:id, :content) }
    remember(contact, Magpie::ChatHelpersClient.new.memories(account.id, history: history, known: known))
  end

  private

  # A chat that was resolved before was read then. Reading it again would bring back what a teammate deleted.
  def last_read_at(conversation, resolved_at)
    conversation.reporting_events.where(name: 'conversation_resolved', event_end_time: ...(resolved_at - 1.second)).maximum(:event_end_time)
  end

  def remember(contact, facts)
    contact.with_lock do
      facts.each do |fact|
        memory = contact.magpie_memories.find_by(id: fact['replaces']) || contact.magpie_memories.new(account: contact.account)
        memory.update!(content: fact['content'])
      end
      Magpie::Memory.trim(contact)
    end
  end
end
