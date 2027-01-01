# Connects Magpie to an account for an AI app. AI apps send the same request twice when an answer takes too long, and
# connecting twice at once would make two Magpie bots, so a second request waits for the first one.
class Magpie::McpAccountConnector
  # Up to 3 seconds of waiting, because the agent service gives up on us after 14.
  LOCK_ATTEMPTS = 12
  LOCK_RETRY_INTERVAL = 0.25
  # Longer than a web request may run, so it only runs out when a process dies.
  LOCK_TTL = 30.seconds

  def initialize(account:, user:)
    @account = account
    @user = user
  end

  # Yields the connected Magpie::AiAgent, for a change that two requests mustn't make at once either.
  # Raises Magpie::AgentClient::Error when Magpie couldn't be connected.
  def perform(&)
    LOCK_ATTEMPTS.times do
      return if lock_manager.with_lock(lock_key, LOCK_TTL) { connect(&) }

      sleep(LOCK_RETRY_INTERVAL)
    end

    # Nothing was made, and a 409 lets the agent service show the sentence.
    raise Magpie::AgentClient::Rejected.new(I18n.t('magpie.ai_agent.unreachable'), :conflict)
  end

  private

  def connect
    ai_agent = Magpie::AiAgent.new(account: @account, user: @user)
    # Does nothing when the request we waited for has connected the account.
    ai_agent.ensure_connected
    yield ai_agent if block_given?
  end

  def lock_manager
    @lock_manager ||= Redis::LockManager.new
  end

  def lock_key
    format(Redis::Alfred::MAGPIE_MCP_CONNECT_LOCK, account_id: @account.id)
  end
end
