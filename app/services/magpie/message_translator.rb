# Translates a chat's messages for a teammate, and learns which language the customer writes in.
class Magpie::MessageTranslator
  MESSAGES_AT_ONCE = 20
  # Two teammates can open the same chat at once. One request translates, and both see the result.
  CLAIMED_FOR = 90.seconds

  pattr_initialize [:conversation!, :locale!, :translator!]

  def perform(messages)
    messages.each_slice(MESSAGES_AT_ONCE) { |some| translate(some) }
  end

  private

  def translate(messages)
    claimed = messages.select { |message| translatable?(message) && claim(message) }
    return if claimed.empty?

    begin
      translated = claimed.zip(translations_for(claimed)).to_h
      translated.each { |message, translation| translation ? save(message, translation) : save_failure(message) }
      remember_language(translated.compact)
    ensure
      claimed.each { |message| Redis::Alfred.delete(claim_key(message)) }
    end
  end

  def translatable?(message)
    !message.private? && message.content.present? && message.translations&.dig(locale).blank?
  end

  def claim(message)
    Redis::Alfred.set(claim_key(message), 1, nx: true, ex: CLAIMED_FOR.to_i)
  end

  def claim_key(message)
    format(Redis::RedisKeys::MESSAGE_TRANSLATION, message_id: message.id, locale: locale)
  end

  def translations_for(messages)
    translator.translate(messages.map(&:content), locale)
  rescue Magpie::Translator::Failed => e
    Rails.logger.warn("[Translation] conversation #{conversation.id}: #{e.message}")
    Array.new(messages.size)
  end

  def save(message, translation)
    text = message.content
    message.with_lock do
      # Deleted or edited while it was being translated.
      next if message.content != text

      message.update!(
        translations: (message.translations || {}).merge(locale => translator.shown(message, translation)),
        source_language: translation.language, translation_provider: translator.provider, translation_failed: nil
      )
    end
  end

  def newer_message?(message)
    conversation.messages.incoming.exists?(['id > ?', message.id])
  end

  def save_failure(message)
    message.with_lock { message.update!(translation_failed: true) }
  end

  # The newest message decides, so replies follow a customer who switches language.
  def remember_language(translated)
    from_customer = translated.select { |message, translation| message.incoming? && translation.language }
    message, translation = from_customer.max_by { |item, _| item.id }
    return if message.nil?

    conversation.with_lock { save_language(translation.language) unless conversation.language && newer_message?(message) }
  end

  def save_language(language)
    conversation.update!(additional_attributes: (conversation.additional_attributes || {}).merge('conversation_language' => language))
  end
end
