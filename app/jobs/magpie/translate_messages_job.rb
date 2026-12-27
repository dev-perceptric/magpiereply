class Magpie::TranslateMessagesJob < ApplicationJob
  queue_as :medium

  def perform(conversation, message_ids, locale)
    translator = Magpie::Translator.automatic_for(conversation)
    return if translator.nil?

    messages = conversation.messages.where(id: message_ids, private: false).to_a
    Magpie::MessageTranslator.new(conversation: conversation, locale: locale, translator: translator).perform(messages)
  end
end
