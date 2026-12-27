# Reads the chats a topic starts with, 20 at a time. What it finds fills the chart and never sets off alerts.
class Magpie::LookBackJob < ApplicationJob
  CHATS_AT_ONCE = 20

  queue_as :low
  discard_on ActiveJob::DeserializationError
  retry_on(Magpie::AgentClient::Error, wait: 1.minute, attempts: 3) { |job, _error| job.arguments.first.update!(error_code: 'unavailable') }

  def perform(topic, version, conversation_ids)
    return if topic.version != version
    return topic.update!(looked_back_at: Time.current) if conversation_ids.empty?

    find_matches(topic, conversation_ids.first(CHATS_AT_ONCE))
    self.class.perform_later(topic, version, conversation_ids.drop(CHATS_AT_ONCE))
  rescue Magpie::AgentClient::Rejected => e
    raise unless e.status == :too_many_requests

    topic.update!(error_code: 'spending_limit')
  end

  private

  def find_matches(topic, ids)
    conversations = topic.account.conversations.where(id: ids).where.not(id: topic.matches.select(:conversation_id))
    found = Magpie::TopicSearch.new(topic.account, topic.condition).among(conversations)[:matching]
    # The description may have changed while Magpie was reading.
    topic.with_lock do
      found.each { |id| topic.matches.create_or_find_by!(conversation_id: id) } if topic.version == arguments.second
    end
  end
end
