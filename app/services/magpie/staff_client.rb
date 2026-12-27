# Magpie's help for staff on the agent service: the reply box buttons and Ask Magpie. Everything asked for counts
# toward the team's monthly uses, and the agent refuses with a sentence the person can read when they're used up.
class Magpie::StaffClient < Magpie::AgentClient
  # Ask Magpie runs in a job, so a step may take longer than a web request.
  STEP_TIMEOUT_SECONDS = 70

  def write(account_id, body)
    request(:post, "/internal/accounts/#{account_id}/staff/write", body, timeout: import_timeout)['text']
  end

  # One model call of an answer: the finished text, or the tools to run before the next step.
  def step(account_id, usage_id:, step:)
    request(:post, "/internal/accounts/#{account_id}/staff/step", { usage_id: usage_id, step: step }, timeout: STEP_TIMEOUT_SECONDS)
  end
end
