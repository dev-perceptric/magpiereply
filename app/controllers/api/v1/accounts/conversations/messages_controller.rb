class Api::V1::Accounts::Conversations::MessagesController < Api::V1::Accounts::Conversations::BaseController
  MAX_AUTO_TRANSLATED = 100

  before_action :ensure_api_inbox, only: :update

  def index
    @messages = message_finder.perform
  end

  def create
    user = Current.user || @resource
    reply_params = Magpie::ReplyTranslation.new(conversation: @conversation, user: user, params: params).perform
    mb = Messages::MessageBuilder.new(user, @conversation, reply_params)
    @message = mb.perform
  rescue Magpie::Translator::Failed => e
    Rails.logger.warn("[Translation] reply in conversation #{@conversation.id}: #{e.message}")
    render json: { error: I18n.t('errors.auto_translate.reply_not_sent'), code: 'reply_not_translated' }, status: :unprocessable_entity
  rescue StandardError => e
    render_could_not_create_error(e.message)
  end

  def update
    Messages::StatusUpdateService.new(message, permitted_params[:status], permitted_params[:external_error]).perform
    @message = message
  end

  def destroy
    ActiveRecord::Base.transaction do
      # keeps the forward marker so replies to a deleted forward stay out of this conversation
      message.update!(content: I18n.t('conversations.messages.deleted'), content_type: :text,
                      content_attributes: message.content_attributes.slice('forwarded_message_id').merge(deleted: true))
      message.attachments.destroy_all
    end
  end

  def retry
    return if message.blank?

    ::SendReplyJob.perform_later(message.id) if claim_message_retry
  rescue StandardError => e
    render_could_not_create_error(e.message)
  end

  # The translations arrive with the message updated events.
  def auto_translate
    return head :forbidden if Magpie::Translator.automatic_for(@conversation).nil?

    message_ids = params[:message_ids]
    unless message_ids.is_a?(Array) && message_ids.size.between?(1, MAX_AUTO_TRANSLATED) && message_ids.all?(Integer)
      return render_could_not_create_error(I18n.t('errors.auto_translate.invalid_messages'))
    end

    Magpie::TranslateMessagesJob.perform_later(@conversation, message_ids, reading_locale)
    head :ok
  end

  def translate
    return head :forbidden if message.private?
    return head :ok if already_translated_content_available?

    translated_content = translate_message

    if translated_content.present?
      translations = (message.translations || {}).merge(permitted_params[:target_language] => translated_content)
      message.update!(translations: translations, translation_provider: translator.provider)
    end

    render json: { content: translated_content }
  rescue Google::Cloud::Error => e
    # `details` carries the clean human message; `message` includes gRPC debug noise
    render_could_not_create_error(e.details.presence || e.message)
  rescue Magpie::Translator::Failed
    render_could_not_create_error(I18n.t('errors.auto_translate.not_translated'))
  end

  private

  # The language Current.user reads the dashboard in.
  def reading_locale
    Current.user&.ui_settings&.dig('locale').presence || Current.account.locale || 'en'
  end

  def translator
    @translator ||= Magpie::Translator.for(Current.account)
  end

  def translate_message
    translator&.translate_message(message, permitted_params[:target_language])
  end

  def message
    @message ||= @conversation.messages.find(permitted_params[:id])
  end

  def message_finder
    @message_finder ||= MessageFinder.new(@conversation, params)
  end

  def claim_message_retry
    message.with_lock do
      next false unless message.failed?

      Messages::StatusUpdateService.new(message, 'sent').perform
      clear_source_id unless @conversation.inbox.api? || @conversation.inbox.web_widget?
      true
    end
  end

  def clear_source_id
    Rails.logger.info "Cleared older source ID #{message.source_id} for message #{message.id}" if message.source_id.present?
    message.update!(source_id: nil)
  end

  def permitted_params
    params.permit(:id, :target_language, :status, :external_error)
  end

  def already_translated_content_available?
    message.translations.present? && message.translations[permitted_params[:target_language]].present?
  end

  # API inbox check
  def ensure_api_inbox
    # Only API inboxes can update messages
    render json: { error: 'Message status update is only allowed for API inboxes' }, status: :forbidden unless @conversation.inbox.api?
  end
end

Api::V1::Accounts::Conversations::MessagesController.prepend_mod_with('Api::V1::Accounts::Conversations::MessagesController')
