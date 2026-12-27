# Puts a teammate's reply into the customer's language before it's saved, so no customer ever sees the untranslated one.
# When that isn't possible it raises, and the teammate decides whether to send the reply as they wrote it.
class Magpie::ReplyTranslation
  include ::DataHelper

  # An email reply can end with the customer's own message, quoted.
  QUOTED = /\n*(?:^>.*(?:\n|\z))+\z/

  pattr_initialize [:conversation!, :user!, :params!]

  # The params to build the message from.
  def perform
    return params unless translatable?
    return params.merge(content_attributes: content_attributes.merge('translation_failed' => true)) if send_as_written?

    language = conversation.language
    if language.blank?
      read_customer_message
      return params
    end
    return params if Magpie::Translator.same_language?(language, locale)

    translated_into(language)
  end

  private

  def translatable?
    user.is_a?(User) && written_reply? && translator.present?
  end

  def written_reply?
    params[:content].present? && params[:message_type].presence.in?([nil, 'outgoing']) &&
      params[:content_type].presence.in?([nil, 'text']) && !cast(params[:private]) &&
      # Approved WhatsApp templates and emails forwarded to someone else go out as they are.
      params.values_at(:template_params, :email_html_content, :campaign_id).none?(&:present?) &&
      content_attributes['forwarded_message_id'].blank?
  end

  def send_as_written?
    cast(params[:send_as_written])
  end

  # Nobody has read the customer's language yet. If their last message says it, it's worth waiting for.
  def read_customer_message
    message = conversation.messages.incoming.where.not(content: [nil, '']).last
    return if message.nil? || message.translations.present?

    Magpie::TranslateMessagesJob.perform_later(conversation, [message.id], locale)
    raise Magpie::Translator::Failed, 'language not known yet'
  end

  def translated_into(language)
    quoted = params[:content][QUOTED].to_s
    typed = params[:content].delete_suffix(quoted)
    return params if typed.blank?

    translation = translator.translate([typed], language).first
    raise Magpie::Translator::Failed, 'a link, number or term was missing' if translation.nil?
    return params if translation.text == typed

    params.merge(content: translation.text + quoted, content_attributes: content_attributes.merge(kept_original(translation, language)))
  end

  # The customer's language is what the message is in now. The teammate's own words stay with it as the translation.
  def kept_original(translation, language)
    written_in = translation.language
    written_in = locale if written_in.nil? || Magpie::Translator.same_language?(written_in, locale)
    { 'translations' => { written_in => params[:content] }, 'source_language' => language, 'translation_provider' => translator.provider }
  end

  def translator
    @translator ||= Magpie::Translator.automatic_for(conversation)
  end

  def locale
    @locale ||= user.ui_settings&.dig('locale').presence || conversation.account.locale || 'en'
  end

  def content_attributes
    @content_attributes ||= begin
      given = params[:content_attributes]
      given = given.is_a?(String) ? safe_parse_json(given) : convert_to_hash(given)
      given.is_a?(Hash) ? given.with_indifferent_access : {}.with_indifferent_access
    end
  end

  def cast(value)
    ActiveModel::Type::Boolean.new.cast(value)
  end
end
