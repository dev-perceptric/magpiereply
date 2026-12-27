# Tells the agent service what the account's plan includes: Magpie's help for staff and the most its AI work may cost.
# A team that hasn't turned Magpie on yet isn't there to tell; Magpie::AiAgent sends the plan when it connects.
class Magpie::Billing::SyncAgentPlanJob < ApplicationJob
  queue_as :default
  retry_on Magpie::AgentClient::Error, wait: :polynomially_longer, attempts: 10
  discard_on Magpie::AgentClient::Rejected

  def perform(account)
    return unless Magpie::AgentClient.configured?

    Magpie::AgentClient.new.set_plan(account.id, Magpie::Billing.agent_plan(account))
  end
end
