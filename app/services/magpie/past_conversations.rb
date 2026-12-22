# The last 90 days of conversations a teammate answered, as the AI builder and Draft with AI read them. Only the
# customer's messages and the team's own replies: no private notes, bot messages or activity lines.
class Magpie::PastConversations
  WINDOW = 90.days
  BUILD_LIMIT = 150
  DRAFT_LIMIT = 40
  MAX_MESSAGES = 20
  # The agent service counts UTF-16 units, where an emoji is two, and refuses a request with a longer message.
  MAX_MESSAGE_UNITS = 2_000
  BYTES_PER_UNIT = 2

  def initialize(account)
    @account = account
  end

  def recent(limit:)
    found = @account.conversations.resolved.where(last_activity_at: WINDOW.ago..).order(last_activity_at: :desc).limit(limit)
                    .pluck(:id, :display_id)
    rows = newest_messages(found.map(&:first)).group_by(&:first)
    found.filter_map { |id, display_id| past_conversation(display_id, rows.fetch(id, [])) }
  end

  private

  # [conversation_id, message_type, content] for each conversation's newest messages, oldest first.
  def newest_messages(ids)
    ranked = readable_messages(ids).select(:conversation_id, :message_type, :content, :created_at, :id, recency)
    Message.unscoped.from(ranked, :messages).where(messages[:recency].lteq(MAX_MESSAGES))
           .order(:conversation_id, :created_at, :id).pluck(:conversation_id, :message_type, :content)
  end

  def readable_messages(ids)
    spoken = Message.unscoped.where(account_id: @account.id, conversation_id: ids, private: false).where.not(content: [nil, ''])
    spoken.incoming.or(spoken.outgoing.where(sender_type: 'User'))
  end

  # 1 for a conversation's newest message, 2 for the one before it, and so on.
  def recency
    window = Arel::Nodes::Window.new.partition(messages[:conversation_id]).order(messages[:created_at].desc, messages[:id].desc)
    Arel::Nodes::NamedFunction.new('ROW_NUMBER', []).over(window).as('recency')
  end

  def messages
    Message.arel_table
  end

  # A draft links back to the conversation it came from, so each one goes by its display id, the number people see.
  def past_conversation(display_id, rows)
    spoken = rows.reject { |_, _, content| content.blank? }
    return unless spoken.any? { |_, type, _| type == 'outgoing' }

    { id: display_id, messages: spoken.map { |_, type, content| { role: type == 'incoming' ? 'customer' : 'agent', content: cut(content) } } }
  end

  # Cuts to the agent's limit without leaving half an emoji at the end.
  def cut(content)
    content.encode('UTF-16LE').byteslice(0, MAX_MESSAGE_UNITS * BYTES_PER_UNIT).scrub(''.encode('UTF-16LE')).encode('UTF-8')
  end
end
