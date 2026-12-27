# Something a team follows across its chats, described in plain words, such as "a customer asks for their money back".
# The dashboard's routes and the automation event still call it a monitor.
class Magpie::Topic < ApplicationRecord
  self.table_name = 'magpie_topics'

  MAX_ACTIVE = 20
  MAX_CONDITION_LENGTH = 500
  # A new topic starts with this much history, and never looks further back than the longest chart.
  FIRST_LOOK = 7.days
  LONGEST_LOOK = 30.days
  # The newest chats. More than this would cost a busy team too much for one topic.
  MAX_CHATS_LOOKED_AT = 2_000

  belongs_to :account
  has_many :matches, dependent: :delete_all, class_name: 'Magpie::TopicMatch'
  has_many :automation_rules, foreign_key: :monitor_id, inverse_of: :topic, dependent: :nullify

  validates :name, presence: true, length: { maximum: 100 }
  validates :condition, presence: true, length: { maximum: MAX_CONDITION_LENGTH }
  validates :icon, :icon_color, presence: true

  scope :active, -> { where(paused_at: nil) }

  def look_back(from)
    update!(version: version + 1, looked_back_at: nil, error_code: nil, covered_from: [from, covered_from].compact.min)
    chats = account.conversations.where(created_at: from..).order(created_at: :desc).limit(MAX_CHATS_LOOKED_AT).pluck(:id, :created_at)
    update!(covered_from: chats.last.last) if chats.size == MAX_CHATS_LOOKED_AT
    Magpie::LookBackJob.perform_later(self, version, chats.map(&:first))
  end

  # The matches were about the old description.
  def change_condition(changes)
    transaction do
      update!(changes)
      matches.delete_all
      update!(gaps: [], looked_back_at: nil, covered_from: earliest_look(covered_from))
    end
    look_back(covered_from) unless paused_at
  end

  def pause
    update!(paused_at: Time.current, version: version + 1) unless paused_at
  end

  def resume(catch_up:)
    from = earliest_look(looked_back_at ? paused_at : covered_from)
    skipped_until = catch_up ? from : Time.current
    gap = skipped_until > paused_at ? [[paused_at.to_i, skipped_until.to_i]] : []
    # Before the first look back finished, nothing was covered yet.
    update!(paused_at: nil, version: version + 1, gaps: gaps + gap, covered_from: looked_back_at ? covered_from : skipped_until)
    catch_up ? look_back(from) : update!(looked_back_at: Time.current)
  end

  def covers?(from, till)
    looked_back_at.present? && from >= covered_from && gaps.none? { |gap_start, gap_end| from.to_i < gap_end && till.to_i > gap_start }
  end

  def state
    return 'paused' if paused_at

    looked_back_at || error_code ? 'live' : 'scanning'
  end

  private

  def earliest_look(time)
    [time, LONGEST_LOOK.ago].max
  end
end
