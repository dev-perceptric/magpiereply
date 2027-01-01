# Sends what was held back while Magpie answered, once it hands the chat over: the away message outside business hours,
# and the form that asks for an email, so the team can reach a customer who has left.
class Magpie::HandoffMessagesJob < ApplicationJob
  queue_as :default

  # Long enough for Magpie's last words to arrive first.
  WAIT = 10.seconds

  def self.schedule(conversation)
    return unless Magpie::ChannelSettings.new(conversation.inbox).holds_templates?

    set(wait: WAIT).perform_later(conversation)
  end

  def perform(conversation)
    return unless conversation.open?
    # A teammate is already there.
    return if conversation.messages.outgoing.where(private: false, sender_type: 'User').exists?(['created_at > ?', 5.minutes.ago])

    # Once a day is enough for the away message.
    MessageTemplates::Template::OutOfOffice.perform_if_applicable(conversation) unless conversation.messages.today.template.exists?
    MessageTemplates::Template::EmailCollect.new(conversation: conversation).perform if asks_for_email?(conversation)
  end

  private

  def asks_for_email?(conversation)
    inbox = conversation.inbox
    inbox.web_widget? && inbox.enable_email_collect && conversation.campaign.blank? && conversation.contact.email.blank?
  end
end
