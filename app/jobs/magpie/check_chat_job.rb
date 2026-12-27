# Waits until a chat has been still for two minutes, then reads it once. Ten quick messages cost one call.
class Magpie::CheckChatJob < ApplicationJob
  STILL_FOR = 2.minutes
  # Only matters if a job was lost. Then the chat can wait again after this.
  WAITING_EXPIRES_IN = 1.hour

  queue_as :low
  discard_on ActiveJob::DeserializationError
  retry_on(Magpie::AgentClient::Error, wait: 1.minute, attempts: 3) { |job, _error| job.flag_topics('unavailable') }

  # One job waits for each chat.
  def self.wait_for(conversation)
    return unless Magpie::AgentClient.available_to?(conversation.account) &&
                  Redis::Alfred.set(waiting_key(conversation), 1, nx: true, ex: WAITING_EXPIRES_IN.to_i)

    set(wait: STILL_FOR).perform_later(conversation)
  end

  def self.waiting_key(conversation)
    "MAGPIE_CHECK_WAITING::#{conversation.id}"
  end

  def perform(conversation)
    Redis::Alfred.delete(self.class.waiting_key(conversation))
    newest = conversation.messages.where(message_type: [:incoming, :outgoing], private: false).maximum(:created_at)
    return if newest.nil?
    return self.class.wait_for(conversation) if newest > STILL_FOR.ago + 5.seconds

    read(conversation)
  end

  def flag_topics(code)
    topics = arguments.first.account.magpie_topics.active
    topics.where(error_code: nil).find_each { |topic| topic.update!(error_code: code) }
  end

  private

  def read(conversation)
    checkup = Magpie::ChatCheckup.new(conversation)
    checkup.perform
    checkup.topics.each { |topic| topic.update!(error_code: nil) if topic.error_code && topic.looked_back_at }
  rescue Magpie::AgentClient::Rejected => e
    raise unless e.status == :too_many_requests

    flag_topics('spending_limit')
  end
end
