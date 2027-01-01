# Tells the agent service whose token it has.
class Internal::Mcp::SessionsController < Internal::Mcp::BaseController
  def show
    render json: {
      user: { id: connection.user.id, name: connection.user.name },
      client_name: connection.client_name,
      scopes: connection.scopes,
      accounts: Magpie::McpConnection.accounts_for(connection.user).order(:name).pluck(:id, :name).map { |id, name| { id: id, name: name } }
    }
  end
end
