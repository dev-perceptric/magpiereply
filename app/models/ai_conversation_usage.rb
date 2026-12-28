# == Schema Information
#
# Table name: ai_conversation_usages
#
#  id              :bigint           not null, primary key
#  bought_credits  :integer          default(0), not null
#  credits         :integer          default(1), not null
#  kind            :string           default("chat"), not null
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
# The credits one conversation used. A chat uses one for everything Magpie answers there in 7 days, and when it answers
# again after that, a new row starts. Website chat keeps one conversation per customer for years. A phone call uses one
# a minute. bought_credits is the part that came from extra credits the team bought.
class AiConversationUsage < ApplicationRecord
  COVERED_FOR = 7.days
  KINDS = %w[chat call].freeze

  belongs_to :account
  belongs_to :conversation

  validates :kind, inclusion: { in: KINDS }

  scope :covering, ->(conversation_id, time = Time.current) { where(conversation_id: conversation_id).where('created_at > ?', time - COVERED_FOR) }
end
