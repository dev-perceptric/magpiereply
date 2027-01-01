# Makes an account for the person who connected an AI app. AI apps try again when an answer takes too long, so a name
# the person already uses gives back that account instead of a second one.
class Magpie::McpAccountCreator
  DAILY_LIMIT = 10
  # The agent service can't connect an account with a longer name. It counts an emoji as one character, as Ruby does.
  MAX_NAME_LENGTH = 200
  CREATED_VIA_MCP = { 'created_via' => 'mcp' }.freeze

  class DailyLimitReached < StandardError; end
  class NameTooLong < StandardError; end

  def initialize(connection:, name:)
    @user = connection.user
    @name = name.to_s.strip
  end

  def perform
    raise NameTooLong if @name.length > MAX_NAME_LENGTH

    created = false
    # The lock makes a second request wait until it can see the account the first one made.
    account = @user.with_lock do
      same_named_account || create_account.tap { created = true }
    end
    # Connecting calls the agent service, so it waits until the lock is gone.
    { account: account, created: created, connected: connect(account) }
  end

  private

  # Compared here because the database's own lower() skips accented letters in some locales.
  def same_named_account
    names = Magpie::McpConnection.accounts_for(@user).order(:id).pluck(:id, :name)
    id, = names.find { |_id, name| name.strip.casecmp?(@name) }
    Account.find(id) if id
  end

  def create_account
    raise DailyLimitReached if created_today >= DAILY_LIMIT

    _user, account = AccountBuilder.new(account_name: @name, email: @user.email, user: @user).perform
    # The onboarding steps are for people who sign up in the dashboard.
    account.update!(custom_attributes: account.custom_attributes.except('onboarding_step').merge(CREATED_VIA_MCP))
    account
  end

  def created_today
    made_here = Account.arel_table[:custom_attributes].contains(CREATED_VIA_MCP)
    @user.accounts.where(made_here).where(created_at: 24.hours.ago..).count
  end

  # The account stays when the agent service can't be reached. The next call that needs Magpie connects it.
  def connect(account)
    Magpie::McpAccountConnector.new(account: account, user: @user).perform
    true
  rescue Magpie::AgentClient::Error => e
    Rails.logger.warn "[Magpie::McpAccountCreator] account #{account.id} isn't connected yet: #{e.message}"
    false
  end
end
