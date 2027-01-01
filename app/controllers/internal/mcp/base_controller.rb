# What the agent service asks on behalf of a person who connected an AI app.
# It proves itself with the service key and sends the person's token next to it.
class Internal::Mcp::BaseController < ActionController::API
  before_action :check_service_key
  before_action :find_connection

  private

  attr_reader :connection

  def check_service_key
    service_key = ENV.fetch('MAGPIE_AGENT_KEY', nil)
    return if service_key.present? &&
              ActiveSupport::SecurityUtils.secure_compare("Bearer #{service_key}", request.authorization.to_s)

    render json: { error: 'invalid_service_key' }, status: :unauthorized
  end

  def find_connection
    # Taken off the request, because error reports include its headers.
    token = request.delete_header('HTTP_X_MCP_TOKEN')
    @connection = Magpie::McpConnection.find(token)
    render json: { error: 'invalid_token' }, status: :unauthorized if connection.nil?
  end
end
