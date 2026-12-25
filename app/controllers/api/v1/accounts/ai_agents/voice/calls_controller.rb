# Calls: what callers asked, how each call ended, and its recording. Administrators only.
class Api::V1::Accounts::AiAgents::Voice::CallsController < Api::V1::Accounts::AiAgents::Voice::BaseController
  def index
    render json: voice_client.calls(Current.account.id, params.permit(:agent_id, :before).to_h)
  end

  def show
    render json: voice_client.call(Current.account.id, params[:id])
  end
end
