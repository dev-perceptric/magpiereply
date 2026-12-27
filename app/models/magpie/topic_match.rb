# A chat that is about one of the team's topics. It stays one, so each chat sets off alerts once.
class Magpie::TopicMatch < ApplicationRecord
  self.table_name = 'magpie_topic_matches'

  belongs_to :topic, class_name: 'Magpie::Topic'
  belongs_to :conversation
end
