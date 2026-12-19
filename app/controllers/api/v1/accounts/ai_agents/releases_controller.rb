# The versions of Magpie's setup that were published, and rolling back to one of them.
class Api::V1::Accounts::AiAgents::ReleasesController < Api::V1::Accounts::AiAgents::BaseController
  def index
    render json: train_client.releases(Current.account.id)
  end

  def rollback
    render json: train_client.rollback_release(Current.account.id, params[:number], by: Current.user.available_name)
  end
end
