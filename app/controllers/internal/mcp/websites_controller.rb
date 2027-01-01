# Gives Magpie a website to read, in an account of the person who connected an AI app.
class Internal::Mcp::WebsitesController < Internal::Mcp::BaseController
  before_action :check_manage_scope
  before_action :find_account

  def create
    Magpie::McpAccountConnector.new(account: account, user: connection.user).perform
    # The agent service checks the address, and names a website by it.
    source = Magpie::AgentClient.new.add_website(account.id, params.permit(:url)[:url])

    render json: { source: { id: source['id'], url: source['name'], status: source['status'] } }, status: :created
  end
end
