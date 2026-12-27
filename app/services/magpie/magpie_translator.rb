# Translates with one small Claude call per text. Links, order numbers, code and the team's glossary terms stay as written.
class Magpie::MagpieTranslator < Magpie::Translator
  MAX_CHARACTERS = 20_000

  def provider
    'captain'
  end

  def available?
    Magpie::AgentClient.available_to?(account)
  end

  # One entry per text, in order, and nil for each that failed.
  def translate(texts, target)
    short = texts.select { |text| text.length <= MAX_CHARACTERS }
    raise Failed, 'too long' if short.empty?

    translations = short.zip(Magpie::ChatHelpersClient.new.translate(account.id, texts: short, target: target)).to_h
    texts.map do |text|
      translation = translations[text]
      Translation.new(translation['text'], known_language(translation['language'])) if translation
    end
  rescue Magpie::AgentClient::Error => e
    raise Failed, e.message
  end
end
