# == Schema Information
#
# Table name: magpie_memories
#
#  id         :bigint           not null, primary key
#  content    :string           not null
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  account_id :bigint           not null
#  contact_id :bigint           not null
#
# Indexes
#
#  index_magpie_memories_on_account_id  (account_id)
#  index_magpie_memories_on_contact_id  (contact_id)
#

# One thing Magpie learned about a customer from an earlier chat, such as "Uses the Pro plan".
class Magpie::Memory < ApplicationRecord
  self.table_name = 'magpie_memories'

  MAX_PER_CONTACT = 20
  # The brain accepts no more.
  MAX_LENGTH = 200

  belongs_to :account
  belongs_to :contact

  validates :content, presence: true, length: { maximum: MAX_LENGTH }

  # The one that changed last comes first.
  scope :newest, -> { order(updated_at: :desc, id: :desc) }

  # The oldest make room for new ones.
  def self.trim(contact)
    contact.magpie_memories.newest.offset(MAX_PER_CONTACT).destroy_all
  end
end
