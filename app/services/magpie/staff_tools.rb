# The tools Ask Magpie runs in the app, as the person who asked.
class Magpie::StaffTools
  LIMIT = 25
  # Searching older messages is slow on a big account.
  WORDS_WINDOW = 90.days
  LAST_WORDS = 200

  class Refused < StandardError; end

  attr_reader :conversation, :read

  # The same chats ConversationPolicy lets them open: their inboxes' and their teams'.
  def self.visible_to(user, account)
    Conversations::PermissionFilterService.new(account.conversations, user, account).perform
                                          .or(account.conversations.where(team: user.teams.where(account: account)))
  end

  def initialize(account:, user:, conversation:)
    @account = account
    @user = user
    @conversation = conversation
    # The chats whose words or customer Magpie saw, so they can be cleared with the customer's data.
    @read = [conversation&.display_id].compact
  end

  # What Claude sees. A problem it can fix comes back as an error it can read.
  def call(name, input)
    case name
    when 'find_chats' then find_chats(input)
    when 'read_chat' then read_chat(input['chat'])
    when 'propose_change' then { card: Magpie::StaffChange.card(chats(input['chats']), input, @user) }
    end
  rescue Refused => e
    { error: e.message }
  end

  private

  def visible
    self.class.visible_to(@user, @account)
  end

  def find_chats(input)
    found = matching(input)
    listed = found.includes(:contact, :inbox, :team, :assignee).limit(LIMIT)
    @read |= listed.map(&:display_id)
    { total: found.count, chats: listed.map { |chat| row(chat) } }
  end

  def read_chat(number)
    chat = chats([number]).first
    @read |= [chat.display_id]
    { title: Magpie::ChatText.title(chat), link: Magpie::ChatText.link(chat), text: Magpie::ChatText.new(chat).full }
  end

  def chats(numbers)
    numbers = Array(numbers).map(&:to_i).uniq
    raise Refused, "Pick 1 to #{LIMIT} chats." unless numbers.size.between?(1, LIMIT)

    found = visible.where(display_id: numbers).includes(:contact, :inbox).to_a
    missing = numbers - found.map(&:display_id)
    raise Refused, "There is no chat #{missing.join(', ')} this teammate can see." if missing.any?

    found
  end

  def matching(input)
    scope = [:by_status, :by_person, :by_customer, :by_place, :by_words].reduce(visible) { |found, filter| send(filter, found, input) }
    return scope.where.not(waiting_since: nil).reorder(waiting_since: :asc) if input['waiting_for_reply']

    scope.reorder(last_activity_at: :desc)
  end

  def by_status(scope, input)
    # Someone looking through a customer's earlier chats means the closed ones too.
    status = input['status'] || (input['same_customer'] || input['words'] ? 'all' : 'open')
    scope = scope.where(status: status) unless status == 'all'
    scope = scope.where(priority: input['priority']) if input['priority']
    scope = scope.where(last_activity_at: input['active_since_days'].to_i.days.ago..) if input['active_since_days']
    scope
  end

  def by_person(scope, input)
    return scope.assigned_to(@user) if input['assigned_to'] == 'me'
    return scope.unassigned if input['assigned_to'] == 'nobody'

    scope
  end

  def by_customer(scope, input)
    return scope unless input['same_customer']
    raise Refused, 'There is no chat open, so there is no customer to look for.' if @conversation.nil?

    scope.where(contact_id: @conversation.contact_id)
  end

  def by_place(scope, input)
    scope = scope.where(inbox: named(@account.inboxes, input['inbox'])) if input['inbox']
    scope = scope.where(team: named(@account.teams, input['team'])) if input['team']
    scope = scope.tagged_with(input['label'].downcase, on: :labels) if input['label']
    scope
  end

  def named(records, name)
    found = records.find { |record| record.name.casecmp?(name) }
    found || raise(Refused, "There is no \"#{name}\". There are: #{records.map(&:name).join(', ')}.")
  end

  def by_words(scope, input)
    return scope if input['words'].blank?

    pattern = "%#{ActiveRecord::Base.sanitize_sql_like(input['words'])}%"
    said = @account.messages.where(created_at: WORDS_WINDOW.ago..).where(Message.arel_table[:content].matches(pattern))
    scope.where(id: said.select(:conversation_id))
  end

  def row(chat)
    {
      chat: chat.display_id, title: Magpie::ChatText.title(chat), link: Magpie::ChatText.link(chat), status: chat.status,
      priority: chat.priority, assigned_to: chat.assignee&.name, team: chat.team&.name, inbox: chat.inbox.name,
      labels: chat.cached_label_list_array, customer_waiting_since: chat.waiting_since&.iso8601, last_activity: chat.last_activity_at.iso8601,
      last_message: Magpie::TextUnits.cut(chat.messages.non_activity_messages.first&.content.to_s, LAST_WORDS)
    }
  end
end
