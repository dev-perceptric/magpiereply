# Which channels Magpie answers on and how each one is set up.
class Api::V1::Accounts::AiAgents::DeploysController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: train_client.deploy_summary(Current.account.id)
  end
end
