# Turns text into another language with the service the team picked under Settings: Magpie or their own Google Translate.
class Magpie::Translator
  # Nothing could be translated: the service is down, paused or near the team's monthly limit.
  class Failed < StandardError; end

  Translation = Struct.new(:text, :language)

  UNKNOWN_LANGUAGE = 'und'.freeze

  pattr_initialize [:account!]

  def self.for(account)
    google = Magpie::GoogleTranslator.new(account: account)
    magpie = Magpie::MagpieTranslator.new(account: account)
    # Before a team picks one, the Google Translate they connected keeps translating.
    chosen = account.settings['translation_provider'] || (google.available? ? google.provider : magpie.provider)
    [google, magpie].sort_by { |translator| translator.provider == chosen ? 0 : 1 }.find(&:available?)
  end

  # The translator for a chat that translates by itself. It's only ever the service the team picked.
  def self.automatic_for(conversation)
    settings = conversation.account.settings
    return unless settings['auto_translate'] == true
    return if conversation.additional_attributes&.dig('auto_translate_disabled')

    translator = self.for(conversation.account)
    translator if translator&.provider == (settings['translation_provider'] || 'captain')
  end

  def self.same_language?(one, other)
    base_language(one) == base_language(other)
  end

  def self.base_language(code)
    code.to_s.split(/[-_]/).first.to_s.downcase
  end

  # The translation of one message, ready to show.
  def translate_message(message, target)
    return if message.content.blank?

    translation = translate([message.content], target).first
    raise Failed, 'a link, number or term was missing' if translation.nil?

    shown(message, translation)
  end

  # An email in HTML is drawn as HTML, so its translation is too.
  def shown(message, translation)
    html = message.content_attributes.dig('email', 'html_content', 'full').present?
    return translation.text if !html || translation.text == message.content

    ChatwootMarkdownRenderer.new(translation.text).render_message(hardbreaks: true).to_s
  end

  private

  def known_language(code)
    code unless code.blank? || code == UNKNOWN_LANGUAGE
  end
end
