# Tells the customer the team is away once Magpie hands a chat over outside business hours. The channel's own message
# was held back while Magpie answered.
class Magpie::AwayMessageJob < ApplicationJob
  queue_as :default

  # Long enough for Magpie's last words to arrive first.
  WAIT = 10.seconds

  def self.schedule(conversation)
    inbox = conversation.inbox
    return unless inbox.out_of_office? && Magpie::ChannelSettings.new(inbox).holds_templates?

    set(wait: WAIT).perform_later(conversation)
  end

  def perform(conversation)
    return unless conversation.open?
    # A teammate is already there, or the customer has read it today.
    return if conversation.messages.outgoing.where(private: false, sender_type: 'User').exists?(['created_at > ?', 5.minutes.ago])
    return if conversation.messages.today.template.exists?

    MessageTemplates::Template::OutOfOffice.perform_if_applicable(conversation)
  end
end
