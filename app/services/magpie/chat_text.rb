# One chat as Magpie reads it: who the customer is, how the chat stands, and its newest messages.
class Magpie::ChatText
  MAX_MESSAGES = 60
  MAX_MESSAGE_UNITS = 2_000
  MAX_UNITS = 40_000
  MAX_SORTED_MESSAGES = 20

  def self.title(conversation)
    I18n.t('magpie.staff.chat_title', number: conversation.display_id, name: conversation.contact.name.presence || I18n.t('magpie.staff.customer'))
  end

  def self.link(conversation)
    "/app/accounts/#{conversation.account_id}/conversations/#{conversation.display_id}"
  end

  # since leaves out what was written before then.
  def initialize(conversation, since: nil)
    @conversation = conversation
    @since = since
  end

  # For a teammate, so private notes are in.
  def full
    lines = newest.map { |message| "[#{message.created_at.strftime('%F %H:%M')}] #{speaker(message)}: #{said(message)}" }
    # The newest messages matter most, so a long chat loses its oldest lines.
    lines.shift while Magpie::TextUnits.count(lines.join("\n")) > MAX_UNITS
    [*about, '', *lines].join("\n")
  end

  # What the customer and the team wrote to each other.
  def history
    newest.reject(&:private).map { |message| { role: message.incoming? ? 'customer' : 'agent', content: said(message) } }
  end

  # For labels, priority, topics and automations. Nil when nothing was written yet.
  def for_sorting(new_since: nil)
    public_messages = newest.reject(&:private).last(MAX_SORTED_MESSAGES)
    return if public_messages.empty?

    { id: @conversation.id, history: history.last(MAX_SORTED_MESSAGES), about: Magpie::CustomerContext.new(conversation: @conversation).text,
      new_messages: new_since && public_messages.count { |message| message.created_at >= new_since }.nonzero? }.compact
  end

  private

  def newest
    @newest ||= @conversation.messages.where(account_id: @conversation.account_id).where.not(message_type: :activity).where(created_at: @since..)
                             .includes(:sender, :attachments).reorder(created_at: :desc, id: :desc).limit(MAX_MESSAGES).reverse
                             .select { |message| said(message).present? }
  end

  def about
    [
      "Title: #{self.class.title(@conversation)}",
      "Link: #{self.class.link(@conversation)}",
      customer,
      "Status: #{@conversation.status}. Priority: #{@conversation.priority || 'none'}. Assigned to: #{@conversation.assignee&.name || 'nobody'}.",
      "Labels: #{@conversation.cached_label_list_array.join(', ').presence || 'none'}"
    ]
  end

  def customer
    contact = @conversation.contact
    checked = @conversation.contact_inbox&.hmac_verified? ? 'checked, they are signed in' : 'not checked'
    "Customer: #{contact.name}, #{contact.email.presence || 'no email'} (#{checked})"
  end

  def speaker(message)
    return "Private note from #{message.sender&.name || 'the team'}" if message.private
    return 'Customer' if message.incoming?

    message.sender.is_a?(User) ? "#{message.sender.name} (team)" : 'Automatic reply'
  end

  def said(message)
    files = message.attachments.map { |file| file.meta&.dig('transcribed_text').presence || "(#{file.file_type})" }
    Magpie::TextUnits.cut([message.content, *files].compact_blank.join("\n"), MAX_MESSAGE_UNITS)
  end
end
