# Tries a topic's description on the team's newest chats, before it's created.
class Magpie::PreviewTopicJob < ApplicationJob
  SAMPLE = 20
  KEPT_FOR = 10.minutes

  queue_as :high

  def self.key(account, token)
    "MAGPIE_TOPIC_PREVIEW::#{account.id}::#{token}"
  end

  def perform(account, token, condition)
    conversations = account.conversations.order(created_at: :desc).limit(SAMPLE).to_a
    found = Magpie::TopicSearch.new(account, condition).among(conversations)
    save(account, token, status: 'done', sampled: found[:read], excluded: conversations.size - found[:read], conversation_ids: found[:matching])
  rescue Magpie::AgentClient::Error => e
    near_limit = e.is_a?(Magpie::AgentClient::Rejected) && e.status == :too_many_requests
    save(account, token, status: 'error', error: near_limit ? 'spending_limit' : 'unavailable')
  end

  private

  def save(account, token, result)
    Redis::Alfred.setex(self.class.key(account, token), result.to_json, KEPT_FOR)
  end
end
