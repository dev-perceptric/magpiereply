# Sessions: one row per conversation Magpie took part in, and the turns inside one.
class Api::V1::Accounts::AiAgents::SessionsController < Api::V1::Accounts::AiAgents::BaseController
  FILTERS = [:before, :channel, :label, :outcome, :handoff, :min_cost, :from, :to, :q, :group, :reason].freeze

  def index
    render json: client.sessions(Current.account.id, params.permit(*FILTERS))
  end

  def show
    render json: client.session_turns(Current.account.id, params[:id])
  end
end
