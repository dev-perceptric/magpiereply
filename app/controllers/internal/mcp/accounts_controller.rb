# Makes an account for the person who connected an AI app.
class Internal::Mcp::AccountsController < Internal::Mcp::BaseController
  include MfaEnforcementGuard

  before_action :check_manage_scope
  before_action :check_signup_enabled
  before_action :check_mfa

  rescue_from Magpie::McpAccountCreator::DailyLimitReached do
    refuse(:daily_limit, :unprocessable_entity, count: Magpie::McpAccountCreator::DAILY_LIMIT)
  end

  rescue_from Magpie::McpAccountCreator::NameTooLong do
    refuse(:name_too_long, :unprocessable_entity, count: Magpie::McpAccountCreator::MAX_NAME_LENGTH)
  end

  def create
    result = Magpie::McpAccountCreator.new(connection: connection, name: params.permit(:name)[:name]).perform
    account = result[:account]

    render json: {
      account: { id: account.id, name: account.name },
      created: result[:created],
      connected: result[:connected],
      trial_ends_at: account.billing&.trial_ends_at,
      url: "#{ENV.fetch('FRONTEND_URL')}/app/accounts/#{account.id}/ai-agent"
    }, status: result[:created] ? :created : :ok
  end

  private

  def check_signup_enabled
    refuse(:signup_off, :forbidden) unless GlobalConfigService.account_signup_enabled?
  end

  # The same people can't make an account with their own API token.
  def check_mfa
    refuse(:mfa_missing, :forbidden) if mfa_enrollment_missing?(connection.user)
  end
end
