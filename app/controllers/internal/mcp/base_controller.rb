# What the agent service asks on behalf of a person who connected an AI app.
# It proves itself with the service key and sends the person's token next to it.
# The agent shows the sentence in an error to the person. The codes in a 401 are for the agent itself.
class Internal::Mcp::BaseController < ActionController::API
  around_action :reset_current
  before_action :check_service_key
  before_action :find_connection

  # Rails tries the last handler first, so the narrower Rejected comes after Error.
  rescue_from Magpie::AgentClient::Error do
    render json: { error: I18n.t('magpie.ai_agent.unreachable') }, status: :bad_gateway
  end

  rescue_from Magpie::AgentClient::Rejected do |error|
    render json: { error: error.message }, status: error.status
  end

  rescue_from ActiveRecord::RecordNotFound do
    refuse(:account_missing, :not_found)
  end

  rescue_from ActiveRecord::RecordInvalid do |error|
    render json: { error: "#{error.record.errors.full_messages.to_sentence}." }, status: :unprocessable_entity
  end

  private

  attr_reader :connection, :account

  # Services below set Current, which would stay on the thread for its next request.
  def reset_current
    yield
  ensure
    Current.reset
  end

  def refuse(reason, status, **values)
    render json: { error: I18n.t(reason, scope: 'magpie.mcp', **values) }, status: status
  end

  def check_service_key
    service_key = ENV.fetch('MAGPIE_AGENT_KEY', nil)
    return if service_key.present? &&
              ActiveSupport::SecurityUtils.secure_compare("Bearer #{service_key}", request.authorization.to_s)

    render json: { error: 'invalid_service_key' }, status: :unauthorized
  end

  def find_connection
    @connection = Magpie::McpConnection.find(request.headers['X-Mcp-Token'])
    render json: { error: 'invalid_token' }, status: :unauthorized if connection.nil?
  end

  def check_manage_scope
    refuse(:manage_missing, :forbidden) unless connection.allows?('magpie:manage')
  end

  # An account whose trial ended is closed here too, as in the rest of its API (docs/billing.md).
  def find_account
    @account = connection.account(params[:account_id])
    render json: { error: I18n.t('magpie.billing.locked') }, status: :payment_required if account.billing_locked?
  end
end
