# Small jobs on the agent service that read chats. It refuses them near the team's monthly limit and
# while Magpie is paused, and then the job is skipped.
class Magpie::ChatHelpersClient < Magpie::AgentClient
  # One Claude call. The agent gives up on it after 15 seconds.
  HELPER_TIMEOUT_SECONDS = 20
  # Up to 20 chats, five at a time.
  SORT_TIMEOUT_SECONDS = 65

  # What to remember about a customer. replaces is the id of the memory a fact takes the place of.
  def memories(account_id, history:, known:)
    request(:post, "/internal/accounts/#{account_id}/chats/memories", { history: history, known: known }, timeout: HELPER_TIMEOUT_SECONDS)['memories']
  end

  # Up to 20 texts. One is a reply somebody is waiting to send, so it has to finish before the web request does.
  def translate(account_id, texts:, target:)
    request(:post, "/internal/accounts/#{account_id}/chats/translate", { texts: texts, target: target },
            timeout: texts.one? ? import_timeout : SORT_TIMEOUT_SECONDS)['translations']
  end

  # Labels, a priority, and in `yes` the positions of the questions that apply, for each chat. Raises when none could be read.
  def sort(account_id, chats:, labels: [], priority: false, questions: [])
    request(:post, "/internal/accounts/#{account_id}/chats/sort",
            { chats: chats, labels: labels.map { |label| { title: label.title, description: label.description } }, priority: priority,
              questions: questions }, timeout: SORT_TIMEOUT_SECONDS)['chats']
  end
end
