# Translates with the Google Translate account the team connected.
class Magpie::GoogleTranslator < Magpie::Translator
  # Google may reword or reformat these, and then the translation can't be used.
  EXACT = %r{https?://[^\s<>()\[\]"']+[^\s<>()\[\]"'.,!?;:]|`[^`\n]+`|#[\w-]*\d[\w-]*|\b\d{5,}\b}

  def provider
    'google_translate'
  end

  def available?
    hook.present?
  end

  # One entry per text, in order, and nil for each that failed.
  def translate(texts, target)
    translated = Integrations::GoogleTranslate::ProcessorService.new(hook: hook).translate_all(texts, target)
    texts.zip(translated).map do |text, translation|
      next if translation.nil? || text.scan(EXACT).any? { |piece| translation.translated_text.exclude?(piece) }

      Translation.new(translation.translated_text, known_language(translation.detected_language_code))
    end
  rescue Google::Cloud::Error => e
    raise Failed, e.details.presence || e.message
  end

  # Google can translate an email's HTML as it is.
  def translate_message(message, target)
    Integrations::GoogleTranslate::ProcessorService.new(hook: hook).translate_message(message, target)
  end

  private

  def hook
    @hook ||= account.hooks.find_by(app_id: 'google_translate')
  end
end
