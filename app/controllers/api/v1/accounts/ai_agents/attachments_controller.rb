# The agent service reads a customer's picture or voice note, and gives back what was said in the voice note. Only the
# account's own Magpie bot may. Files come from the app's own storage, so the service never follows a link.
class Api::V1::Accounts::AiAgents::AttachmentsController < Api::V1::Accounts::BaseController
  MAX_TRANSCRIPT = 10_000

  before_action :ensure_magpie_bot
  before_action :fetch_attachment

  def show
    content = Magpie::AttachmentReader.new(@attachment).perform
    return head :unprocessable_entity unless content

    send_data content.data, type: content.type
  end

  def update
    return head :unprocessable_entity unless @attachment.audio?

    text = params.require(:transcribed_text).to_s.first(MAX_TRANSCRIPT)
    @attachment.update!(meta: (@attachment.meta || {}).merge('transcribed_text' => text))
    # The transcript shows under the voice note for everyone who has the chat open.
    @attachment.message.reload.send_update_event
    head :no_content
  end

  private

  def ensure_magpie_bot
    return if Magpie::AiAgent.bot_of?(Current.account, Current.user)

    render json: { error: 'Only the Magpie AI bot can read attachments' }, status: :unauthorized
  end

  def fetch_attachment
    @attachment = Attachment.where(account_id: Current.account.id).find(params[:id])
    head :not_found unless @attachment.message.incoming?
  end
end
