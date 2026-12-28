# Puts a finished phone call in the inbox: a conversation with the caller, holding a summary note and what was said.
#
# Calls land in an inbox of their own, made with the first one. It's an API channel with nothing on the other end, so
# replies are off there (Conversations::MessageWindowService) and the team calls back or emails instead.
class Magpie::VoiceCallRecorder
  INBOX_MARK = 'magpie_voice'.freeze

  def initialize(account:, bot:, call:)
    @account = account
    @bot = bot
    @call = call
  end

  # The same call again answers with the conversation it already has.
  def perform
    conversation = @account.conversations.find_by(identifier: identifier) || add_conversation
    Magpie::Billing::CreditMeter.new(@account).count_call(conversation, @call[:seconds])
    conversation
  end

  private

  def add_conversation
    conversation = ActiveRecord::Base.transaction { create_conversation.tap { |created| add_messages(created) } }
    # Incoming messages open a conversation, so a call that needs no one is resolved after they're in.
    conversation.resolved! unless @call[:needs_reply]
    conversation
  end

  def identifier
    "magpie-call-#{@call[:call_id]}"
  end

  def inbox
    @inbox ||= @account.inboxes.joins('INNER JOIN channel_api ON channel_api.id = inboxes.channel_id')
                       .where(channel_type: 'Channel::Api')
                       .find_by('channel_api.additional_attributes @> ?', { INBOX_MARK => true }.to_json) || create_inbox
  end

  def create_inbox
    # The banner over the reply box, in place of the one about a reply window.
    attributes = { INBOX_MARK => true, 'agent_reply_time_window_message' => I18n.t('magpie.voice.no_reply') }
    channel = @account.api_channels.create!(additional_attributes: attributes)
    @account.inboxes.create!(name: I18n.t('magpie.voice.inbox_name'), channel: channel)
  end

  def create_conversation
    phone = @call[:caller].presence if @call[:caller].to_s.match?(/\A\+[1-9]\d{1,14}\z/)
    contact_inbox = ContactInboxWithContactBuilder.new(
      inbox: inbox,
      # Someone who hides their number is a new contact each time.
      source_id: phone || identifier,
      contact_attributes: { name: @call[:caller_name].presence || phone || I18n.t('magpie.voice.unknown_caller'), phone_number: phone }
    ).perform
    @account.conversations.create!(inbox: inbox, contact: contact_inbox.contact, contact_inbox: contact_inbox, identifier: identifier)
  end

  def add_messages(conversation)
    message = { account: @account, inbox: inbox }
    Array(@call[:transcript]).each do |line|
      from_caller = line[:who] == 'caller'
      conversation.messages.create!(message.merge(content: line[:text], message_type: from_caller ? :incoming : :outgoing,
                                                  sender: from_caller ? conversation.contact : @bot))
    end
    conversation.messages.create!(message.merge(content: note, message_type: :outgoing, private: true, sender: @bot))
  end

  def note
    minutes, seconds = @call[:seconds].to_i.divmod(60)
    left = @call[:message]
    [
      "**#{I18n.t('magpie.voice.note_title', agent: @call[:agent_name], length: format('%<m>d:%<s>02d', m: minutes, s: seconds))}**",
      @call[:summary].presence,
      left && "#{I18n.t('magpie.voice.message_left')} #{left[:text]}",
      left && left[:phone].present? && "#{I18n.t('magpie.voice.call_back')} #{left[:phone]}",
      "[#{I18n.t('magpie.voice.recording')}](#{ENV.fetch('FRONTEND_URL', '')}/app/accounts/#{@account.id}/ai-agent/calls/#{@call[:call_id]})"
    ].compact_blank.join("\n\n")
  end
end
