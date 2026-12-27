# AI agent → Connectors: a team's own APIs, used for one signed-in customer at a time. Administrators only.
class Api::V1::Accounts::AiAgents::ConnectorsController < Api::V1::Accounts::AiAgents::BaseController
  AUTH_FIELDS = [:kind, :header, :value].freeze
  INPUT_FIELDS = [:name, :kind, :ask].freeze

  def index
    teams = Current.account.teams.order(:name).map { |team| { id: team.id, name: team.name } }
    render json: { connectors: connectors_client.connectors(Current.account.id), teams: teams }
  end

  def create
    render json: { connector: connectors_client.create_connector(Current.account.id, connector_params) }, status: :created
  end

  def update
    render json: { connector: connectors_client.update_connector(Current.account.id, params[:id], connector_params) }
  end

  def enabled
    turned_on = ActiveModel::Type::Boolean.new.cast(params.require(:enabled))
    render json: { connector: connectors_client.set_connector_enabled(Current.account.id, params[:id], turned_on) }
  end

  def destroy
    connectors_client.remove_connector(Current.account.id, params[:id])
    head :no_content
  end

  def test
    request = params.permit(:id, :url, :email, auth: AUTH_FIELDS, inputs: [INPUT_FIELDS], values: {})
    render json: { fields: connectors_client.test_connector(Current.account.id, request.to_h) }
  end

  private

  def connector_params
    permitted = params.permit(:name, :purpose, :method, :url, :body, :done_message, :approver_team_id, :email_field, :enabled,
                              auth: AUTH_FIELDS, inputs: [INPUT_FIELDS], fields: [])
    Current.account.teams.find(permitted[:approver_team_id]) if permitted[:approver_team_id].present?
    permitted.to_h
  end
end
