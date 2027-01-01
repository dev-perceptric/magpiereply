# Adds a chat widget for a website, in an account of the person who connected an AI app.
class Internal::Mcp::ChatWidgetsController < Internal::Mcp::BaseController
  before_action :check_manage_scope
  before_action :find_account

  rescue_from Magpie::McpWidgetCreator::InvalidInput do |error|
    render json: { error: error.message }, status: :unprocessable_entity
  end

  def create
    result = Magpie::McpWidgetCreator.new(account: account, user: connection.user, attributes: widget_params).perform
    inbox = result[:inbox]

    render json: {
      inbox: { id: inbox.id, name: inbox.name },
      created: result[:created],
      magpie_mode: result[:magpie_mode],
      magpie_problem: result[:magpie_problem],
      script: inbox.channel.web_widget_script
    }, status: result[:created] ? :created : :ok
  end

  private

  def widget_params
    params.permit(:website_url, :name, :welcome_title, :welcome_tagline, :color)
  end
end
