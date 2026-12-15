# The AI Agent tab's first screen: how Magpie did, week by week, and what needs a person.
class Api::V1::Accounts::AiAgents::OverviewsController < Api::V1::Accounts::AiAgents::BaseController
  def show
    render json: client.overview(Current.account.id)
  end
end
