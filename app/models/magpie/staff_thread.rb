# == Schema Information
#
# Table name: copilot_threads
#
#  id           :bigint           not null, primary key
#  title        :string           not null
#  created_at   :datetime         not null
#  updated_at   :datetime         not null
#  account_id   :bigint           not null
#  assistant_id :integer
#  user_id      :bigint           not null
#
# Indexes
#
#  index_copilot_threads_on_account_id    (account_id)
#  index_copilot_threads_on_assistant_id  (assistant_id)
#  index_copilot_threads_on_user_id       (user_id)
#

# One teammate's chat with Ask Magpie. Nobody else sees it.
class Magpie::StaffThread < ApplicationRecord
  self.table_name = 'copilot_threads'

  TITLE_LENGTH = 100
  # As long as the agent service keeps what Magpie wrote.
  KEPT_FOR = 180.days

  belongs_to :account
  belongs_to :user
  has_many :messages, -> { order(:id) }, class_name: 'Magpie::StaffMessage', foreign_key: :copilot_thread_id,
                                         inverse_of: :thread, dependent: :destroy

  validates :title, presence: true

  # Saves the question and starts the answer. conversation is the chat the person has open, if any.
  def ask(text, conversation)
    question = transaction do
      save!
      messages.assistant_approval.each { |card| Magpie::StaffChange.new(card).lapse }
      messages.create!(message_type: :user, message: { content: text, chats: [conversation&.display_id].compact })
    end
    # Enqueued after the save, so the job never looks for a question that isn't there yet.
    Magpie::StaffAnswerJob.perform_later(question)
    question
  end

  # The question Magpie is still answering.
  def open_question
    question = messages.user.last
    question if question && !question.stopped? && messages.where(id: (question.id + 1)..).answered.none?
  end

  # Whether anything in it came from one of these chats, by the number people see.
  def about_any?(display_ids)
    messages.any? { |message| message.chats.intersect?(display_ids) }
  end

  def push_event_data
    { id: id, title: title, created_at: created_at.to_i }
  end
end
