# == Schema Information
#
# Table name: ai_conversation_usages
#
#  id              :bigint           not null, primary key
#  created_at      :datetime         not null
#  updated_at      :datetime         not null
#  account_id      :bigint           not null
#  conversation_id :bigint           not null
#
# Indexes
#
#  index_ai_conversation_usages_on_account_id_and_created_at       (account_id,created_at)
#  index_ai_conversation_usages_on_conversation_id_and_created_at  (conversation_id,created_at)
#
# One AI conversation that a plan counts: everything Magpie answers in a conversation for 7 days from its first answer.
# When it answers there again after that, a new one starts. Website chat keeps one conversation per customer for years.
class AiConversationUsage < ApplicationRecord
  COVERED_FOR = 7.days

  belongs_to :account
  belongs_to :conversation

  scope :covering, ->(conversation_id, time = Time.current) { where(conversation_id: conversation_id).where('created_at > ?', time - COVERED_FOR) }

  # Counts Magpie's answer, unless the conversation is already covered. The lock keeps two answers sent at the same
  # moment from counting twice.
  def self.record(message)
    Conversation.find(message.conversation_id).with_lock do
      next if covering(message.conversation_id, message.created_at).exists?

      create!(account_id: message.account_id, conversation_id: message.conversation_id, created_at: message.created_at)
    end
  end
end
