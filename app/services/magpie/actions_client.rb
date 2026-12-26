# Refunds Magpie proposed in a conversation, and what a teammate decides about them.
class Magpie::ActionsClient < Magpie::AgentClient
  # The agent reads the payment from Stripe before it answers.
  DECISION_TIMEOUT_SECONDS = 45

  def actions(account_id, conversation_id:, actor:)
    request(:post, "/internal/accounts/#{account_id}/actions/list", { conversation_id: conversation_id, actor: actor })['actions']
  end

  def decide(account_id, action_id, decision, attributes)
    request(:post, "/internal/accounts/#{account_id}/actions/#{action_id.to_i}/#{decision}", attributes, timeout: decision_timeout)['action']
  end

  private

  # Like import_timeout: give up just before rack-timeout would end the request with an error page.
  def decision_timeout
    [DECISION_TIMEOUT_SECONDS, ENV.fetch('RACK_TIMEOUT_SERVICE_TIMEOUT', 15).to_i - 1].min
  end
end
