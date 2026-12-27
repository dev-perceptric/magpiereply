# What MagpieReply holds about one Shopify customer, as a text file a store owner can read and pass on:
# their contact details and what Magpie remembers, their messages with the team and the orders Magpie looked up.
# Private notes stay out.
class Shopify::CustomerDataFile
  CONTACT_FIELDS = {
    'Name' => :name, 'Email' => :email, 'Phone' => :phone_number, 'Your own ID for them' => :identifier,
    'First seen' => :created_at, 'Last active' => :last_activity_at
  }.freeze

  def initialize(name:, shop:, contacts:, conversations:, lookups:)
    @name = name
    @shop = shop
    @contacts = contacts
    @conversations = conversations
    @lookups = lookups
  end

  # nil when there is nothing about them.
  def text
    sections = @contacts.map { |contact| contact_section(contact) }
    sections += @conversations.map { |conversation| conversation_section(conversation) }
    sections += @lookups.map { |lookup| lookup_section(lookup) }
    "#{[heading, *sections].join("\n\n")}\n" if sections.any?
  end

  private

  def heading
    "Data MagpieReply holds about #{@name}\nStore: #{@shop}\nPrepared: #{time(Time.current)}"
  end

  def contact_section(contact)
    fields = CONTACT_FIELDS.transform_values { |field| contact.public_send(field) }
    details = fields.merge(contact.additional_attributes.to_h, contact.custom_attributes.to_h).compact_blank
    details['Magpie remembers'] = contact.magpie_memories.newest.pluck(:content).join('; ')
    section('Contact details', details.map { |label, value| "#{label}: #{shown(value)}" })
  end

  def conversation_section(conversation)
    messages = conversation.messages.where(private: false).where.not(message_type: :activity).includes(:sender, :attachments)
    section("Conversation #{conversation.display_id}, started #{time(conversation.created_at)}", messages.find_each.map { |message| line(message) })
  end

  def lookup_section(lookup)
    result = lookup['result']
    section("Orders Magpie looked up in conversation #{lookup['conversation_id']}, #{time(Time.zone.parse(lookup['at']))}",
            [result.is_a?(String) ? result : JSON.pretty_generate(result)])
  end

  def section(title, lines)
    "#{title}\n#{'-' * title.length}\n#{lines.join("\n")}"
  end

  def line(message)
    parts = [message.content, *message.attachments.map { |attachment| "(attached #{attachment.file_type})" }]
    "#{time(message.created_at)}, #{sender(message)}: #{parts.compact_blank.join(' ')}"
  end

  def sender(message)
    message.sender.try(:name).presence || (message.incoming? ? 'Customer' : 'Your team')
  end

  def shown(value)
    case value
    when Time then time(value)
    when Hash, Array then value.to_json
    else value
    end
  end

  def time(value)
    value.utc.strftime('%Y-%m-%d %H:%M UTC')
  end
end
