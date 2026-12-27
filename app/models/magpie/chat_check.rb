# How far Magpie has read a chat for labels, priority, topics and "Magpie checks" conditions.
class Magpie::ChatCheck < ApplicationRecord
  self.table_name = 'magpie_chat_checks'

  belongs_to :account
  belongs_to :conversation
end
