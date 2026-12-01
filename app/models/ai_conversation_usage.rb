# == Schema Information
#
# Table name: ai_conversation_usages
#
#  id              :bigint           not null, primary key
#  reported_at     :datetime
#  created_at      :datetime         not null
#  updated_at      :datetime         not null
#  account_id      :bigint           not null
#  conversation_id :bigint           not null
#
# Indexes
#
#  index_ai_conversation_usages_on_account_id_and_created_at  (account_id,created_at)
#  index_ai_conversation_usages_on_conversation_id            (conversation_id) UNIQUE
#
# One row per conversation in which Magpie sent at least one reply itself: the "AI conversation" plans count and
# Stripe bills past the included amount. A conversation counts once, however many replies Magpie sends.
class AiConversationUsage < ApplicationRecord
  belongs_to :account
  # One row per conversation is enforced by the unique index, which create_or_find_by relies on.
  belongs_to :conversation
end
