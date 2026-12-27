# Small background jobs on the agent service that read one chat. It refuses them near the team's monthly limit and
# while Magpie is paused, and then the job is skipped.
class Magpie::ChatHelpersClient < Magpie::AgentClient
  # One Claude call. The agent gives up on it after 15 seconds.
  HELPER_TIMEOUT_SECONDS = 20

  # What to remember about a customer. replaces is the id of the memory a fact takes the place of.
  def memories(account_id, history:, known:)
    request(:post, "/internal/accounts/#{account_id}/chats/memories", { history: history, known: known }, timeout: HELPER_TIMEOUT_SECONDS)['memories']
  end
end
