# A change Ask Magpie proposed, on the card the person approves. The card says exactly what will change, can be
# approved for 5 minutes, and covers up to 25 chats. Approving it changes them as that person, with their permissions.
class Magpie::StaffChange
  VALID_FOR = 5.minutes
  MAX_TEXT = 4_000

  Refused = Magpie::StaffTools::Refused

  # The approval card's message, or Refused with a reason Claude can pass on.
  def self.card(chats, input, user)
    plan = Magpie::StaffChangePlan.new(chats, input, user)
    {
      chats: chats.map(&:display_id),
      change: { action: input['action'], with: plan.with },
      approval: {
        status: 'awaiting_approval', action: input['action'], summary: plan.summary, values: plan.values, content: plan.text,
        count: chats.size, targets: chats.map { |chat| target(chat) }, warning: plan.warning, expires_at: VALID_FOR.from_now.to_i
      }.compact
    }
  end

  def self.target(chat)
    { label: Magpie::ChatText.title(chat), url: Magpie::ChatText.link(chat) }
  end

  def initialize(card)
    @card = card
  end

  # Both answer whether the decision counted. A card that ran out or was already decided stays as it is.
  def approve
    decide('approved', progress: { done: 0, total: approval['count'], applied: 0, not_changed: 0, finished: false }) do
      Magpie::StaffChangeJob.perform_later(@card)
    end
  end

  def reject
    decide('rejected') { answer(I18n.t('magpie.staff.change.rejected')) }
  end

  # The person asked something else instead.
  def lapse
    @card.with_lock { update_approval(status: 'expired') if waiting? }
  end

  # How a later question reads this card.
  def in_words
    "(I proposed #{change['action']} #{change['with'].to_json} for chats #{@card.chats.join(', ')}. It is #{approval['status']}.)"
  end

  # Each chat is marked before it's touched, so a job that runs again never sends a reply twice.
  def carry_out
    return if approval.dig('progress', 'finished')

    @card.chats.each do |number|
      next if marked(number)

      mark(number, 'started')
      mark(number, 'changed') if apply_to(number)
      report(finished: false)
    end
    report(finished: true)
    answer(outcome)
  end

  private

  def approval
    @card.message['approval']
  end

  def change
    @card.message['change']
  end

  def waiting?
    approval['status'] == 'awaiting_approval'
  end

  def decide(status, **details)
    decided = @card.with_lock do
      in_time = waiting? && approval['expires_at'] > Time.current.to_i
      update_approval(status: in_time ? status : 'expired', **(in_time ? details : {})) if waiting?
      in_time
    end
    yield if decided
    decided
  end

  def update_approval(details)
    @card.update!(message: @card.message.merge('approval' => approval.merge(details.deep_stringify_keys)))
  end

  def answer(text)
    @card.thread.messages.create!(message_type: :assistant, message: { content: text, chats: @card.chats })
  end

  def apply_to(number)
    user = @card.thread.user
    chat = Magpie::StaffTools.visible_to(user, @card.account).find_by(display_id: number)
    return false if chat.nil?

    Magpie::StaffChangeApplier.new(chat, change['action'], change['with'], user).perform
    true
  rescue ActiveRecord::RecordInvalid, ActiveRecord::RecordNotFound, Refused
    false
  end

  def marked(number)
    change.dig('chats', number.to_s)
  end

  def mark(number, state)
    marks = (change['chats'] || {}).merge(number.to_s => state)
    @card.update!(message: @card.message.merge('change' => change.merge('chats' => marks)))
  end

  def report(finished:)
    changed, other = @card.chats.select { |number| marked(number) }.partition { |number| marked(number) == 'changed' }
    targets = other.map { |number| approval['targets'][@card.chats.index(number)] }
    update_approval(progress: { done: changed.size + other.size, total: approval['count'], applied: changed.size,
                                not_changed: other.size, not_changed_targets: targets, finished: finished })
  end

  def outcome
    applied, total = approval['progress'].values_at('applied', 'total')
    return I18n.t('magpie.staff.change.done', count: total) if applied == total

    I18n.t('magpie.staff.change.partly_done', applied: applied, total: total)
  end
end
