# Keys that let a team's own AI app read its setup and suggest changes through the agent's MCP server.
class Api::V1::Accounts::AiAgents::McpKeysController < Api::V1::Accounts::AiAgents::BaseController
  MAX_NAME = 60

  def index
    render json: drafting_client.mcp_keys(Current.account.id)
  end

  # The answer holds the secret, which nobody can read again later.
  def create
    name = params[:name].is_a?(String) ? params[:name].strip : ''
    return refuse(:name_invalid) unless Magpie::TextUnits.count(name).between?(1, MAX_NAME)

    render json: drafting_client.create_mcp_key(Current.account.id, name: name, by: Current.user.available_name), status: :created
  end

  def destroy
    render json: drafting_client.revoke_mcp_key(Current.account.id, params[:id])
  end
end
