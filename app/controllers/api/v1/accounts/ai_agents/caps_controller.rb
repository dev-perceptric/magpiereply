# The monthly limit and the per-conversation limit on what Magpie may spend.
class Api::V1::Accounts::AiAgents::CapsController < Api::V1::Accounts::AiAgents::BaseController
  before_action :check_caps

  def update
    render json: client.set_caps(
      Current.account.id,
      monthly_cap_usd: params[:monthly_cap_usd],
      conversation_cap_usd: params[:conversation_cap_usd]
    )
  end

  private

  # Both keys must be sent. Only the conversation cap may be null, which removes it. The agent checks the ranges.
  def check_caps
    return if params.key?(:monthly_cap_usd) && params.key?(:conversation_cap_usd) &&
              params[:monthly_cap_usd].is_a?(Numeric) &&
              (params[:conversation_cap_usd].nil? || params[:conversation_cap_usd].is_a?(Numeric))

    render json: { error: I18n.t('magpie.ai_agent.caps_invalid') }, status: :unprocessable_entity
  end
end
