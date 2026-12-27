# == Schema Information
#
# Table name: copilot_messages
#
#  id                :bigint           not null, primary key
#  message           :jsonb            not null
#  message_type      :integer          default("user")
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#  account_id        :bigint           not null
#  copilot_thread_id :bigint           not null
#
# Indexes
#
#  index_copilot_messages_on_account_id         (account_id)
#  index_copilot_messages_on_copilot_thread_id  (copilot_thread_id)
#

# A line in Ask Magpie: the person's question, a step Magpie took, its answer, or a change waiting for approval.
class Magpie::StaffMessage < ApplicationRecord
  self.table_name = 'copilot_messages'

  # Kept for the server: the chats the text came from, and what an approved change does.
  PRIVATE_KEYS = %w[chats change].freeze
  MAX_QUESTION = 4_000

  belongs_to :thread, class_name: 'Magpie::StaffThread', foreign_key: :copilot_thread_id, inverse_of: :messages, touch: true
  belongs_to :account

  enum :message_type, { user: 0, assistant: 1, assistant_thinking: 2, assistant_approval: 3 }

  scope :answered, -> { where(message_type: [:assistant, :assistant_approval]) }

  before_validation { self.account ||= thread&.account }
  validate :question_length, if: :user?

  after_create_commit { broadcast(Events::Types::COPILOT_MESSAGE_CREATED) }
  after_update_commit { broadcast(Events::Types::COPILOT_MESSAGE_UPDATED) if shown_part_changed? }

  def content
    message['content']
  end

  def chats
    message['chats'] || []
  end

  def stopped?
    message['status'] == 'stopped'
  end

  def stop
    with_lock { update!(message: message.merge('status' => 'stopped')) }
  end

  def push_event_data
    {
      id: id,
      message_type: message_type,
      # The panel approves a change, and groups the steps of an answer, by run_id.
      message: message.except(*PRIVATE_KEYS).merge('run_id' => id),
      copilot_thread: { id: copilot_thread_id },
      created_at: created_at.to_i,
      updated_at: updated_at.to_f
    }
  end

  private

  def shown_part_changed?
    before, after = saved_change_to_message
    before&.except(*PRIVATE_KEYS) != after&.except(*PRIVATE_KEYS)
  end

  def question_length
    errors.add(:message, :blank) if content.blank?
    errors.add(:message, :too_long, count: MAX_QUESTION) if content.to_s.length > MAX_QUESTION
  end

  def broadcast(event)
    ActionCableBroadcastJob.perform_later([thread.user.pubsub_token], event, push_event_data.merge(account_id: account_id).as_json)
  end
end
