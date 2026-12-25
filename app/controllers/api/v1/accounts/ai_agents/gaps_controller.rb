# Content → Recommendations: questions Magpie could not answer from the content. Administrators only.
class Api::V1::Accounts::AiAgents::GapsController < Api::V1::Accounts::AiAgents::BaseController
  def index
    render json: train_client.gaps(Current.account.id, conversation_id: params[:conversation_id])
  end

  def dismiss
    train_client.dismiss_gap(Current.account.id, params[:id])
    head :no_content
  end
end
