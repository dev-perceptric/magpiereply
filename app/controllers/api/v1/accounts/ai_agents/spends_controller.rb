# Spend: what Magpie cost this month and over the last 7, 30 or 90 days.
class Api::V1::Accounts::AiAgents::SpendsController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: client.spend(Current.account.id, days: params[:days])
  end
end
