# How often Magpie used each guideline, rule, procedure or source in the last 28 days.
class Api::V1::Accounts::AiAgents::StatsController < Api::V1::Accounts::AiAgents::BaseController
  KINDS = %w[guidance rule procedure source tool].freeze

  before_action :ensure_known_kind

  def show
    render json: train_client.item_stats(Current.account.id, params[:kind])
  end

  private

  def ensure_known_kind
    head :not_found unless KINDS.include?(params[:kind])
  end
end
