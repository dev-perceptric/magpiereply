# Checks a change Claude proposed against what the account has, and words it for the approval card.
class Magpie::StaffChangePlan
  ACTIONS = %w[add_labels assign_agent unassign_agent assign_team set_status set_priority add_private_note send_reply].freeze
  STATUSES = Conversation.statuses.keys.freeze
  PRIORITIES = Conversation.priorities.keys.freeze

  # with is what the change needs to run; values and summary are the card's words.
  attr_reader :with, :values, :summary, :text, :warning

  def initialize(chats, input, user)
    @chats = chats
    @input = input
    @user = user
    @account = chats.first.account
    @with = {}
    @values = {}
    refuse("There is no action \"#{input['action']}\".") unless ACTIONS.include?(input['action'])
    @summary = input['action'].upcase
    send(input['action'])
  end

  private

  def refuse(reason)
    raise Magpie::StaffTools::Refused, reason
  end

  def add_labels
    asked = Array(@input['labels']).map { |label| label.to_s.downcase }.uniq
    titles = @account.labels.pluck(:title)
    unknown = asked - titles
    refuse("The team has these labels: #{titles.join(', ')}.") if asked.empty? || unknown.any?

    @with = { labels: asked }
    @values = { labels: asked }
  end

  def assign_agent
    agent = named_agent
    outside = @chats.reject { |chat| chat.inbox.assignable_agents.include?(agent) }
    refuse("#{agent.name} doesn't work in the inbox of chat #{outside.map(&:display_id).join(', ')}.") if outside.any?

    @with = { agent_id: agent.id }
    @values = { agents: agent.name }
  end

  def named_agent
    name = @input['agent'].to_s
    return @user if name.casecmp?('me')

    found = @account.users.select { |user| [user.name, user.available_name, user.email].any? { |own| own.casecmp?(name) } }
    refuse("The team is: #{@account.users.map(&:name).join(', ')}. Two people can share a name, so use an email if it's unclear.") unless found.one?
    found.first
  end

  def unassign_agent; end

  def assign_team
    team = @account.teams.find { |candidate| candidate.name.casecmp?(@input['team'].to_s) }
    refuse("The teams are: #{@account.teams.map(&:name).join(', ')}.") if team.nil?

    @with = { team_id: team.id }
    @values = { team: team.name }
  end

  def set_status
    status = @input['status']
    refuse("The status is one of: #{STATUSES.join(', ')}.") unless STATUSES.include?(status)

    @with = { status: status }
    @summary = "SET_STATUS_#{status.upcase}"
    @warning = 'CSAT_SURVEY' if status == 'resolved' && @chats.any? { |chat| chat.inbox.csat_survey_enabled? }
  end

  def set_priority
    priority = @input['priority']
    refuse("The priority is one of: #{PRIORITIES.join(', ')}, none.") unless [*PRIORITIES, 'none'].include?(priority)

    @with = { priority: priority == 'none' ? nil : priority }
    @summary = priority == 'none' ? 'REMOVE_PRIORITY' : "SET_PRIORITY_#{priority.upcase}"
  end

  def add_private_note
    write_text
  end

  def send_reply
    write_text
    closed = @chats.reject(&:can_reply?)
    refuse("The time to reply to chat #{closed.map(&:display_id).join(', ')} has passed.") if closed.any?

    @warning = 'SEND_REPLY'
  end

  def write_text
    @text = @input['text'].to_s.strip
    refuse("Write the text, up to #{Magpie::StaffChange::MAX_TEXT} characters.") unless @text.length.between?(1, Magpie::StaffChange::MAX_TEXT)

    @with = { text: @text }
  end
end
