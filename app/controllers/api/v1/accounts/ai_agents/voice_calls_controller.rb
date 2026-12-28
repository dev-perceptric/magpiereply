# The agent service adds a finished phone call to the inbox. Only the account's own Magpie bot may.
class Api::V1::Accounts::AiAgents::VoiceCallsController < Api::V1::Accounts::BaseController
  # Customer messages are saved while an account is locked, and so are the ones callers leave.
  skip_before_action :check_billing_lock
  before_action :ensure_magpie_bot

  def create
    conversation = Magpie::VoiceCallRecorder.new(account: Current.account, bot: Current.user, call: call_params).perform
    render json: { conversation_id: conversation.display_id }
  end

  private

  def ensure_magpie_bot
    return if Magpie::AiAgent.bot_of?(Current.account, Current.user)

    render json: { error: 'Only the Magpie AI bot can add phone calls' }, status: :unauthorized
  end

  def call_params
    params.permit(:call_id, :agent_name, :caller, :caller_name, :started_at, :seconds, :summary, :needs_reply,
                  message: [:text, :phone], transcript: [:who, :text]).to_h.with_indifferent_access
  end
end
