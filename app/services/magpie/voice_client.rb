# The voice pages' side of the agent service: phone agents, their numbers, calls and test calls.
class Magpie::VoiceClient < Magpie::AgentClient
  # Publishing and test calls wait for Cartesia, which runs the calls.
  VOICE_TIMEOUT_SECONDS = 45

  def voice(account_id)
    request(:get, base(account_id))
  end

  def options(account_id)
    voice_request(:get, "#{base(account_id)}/options")
  end

  def create_agent(account_id, attributes)
    voice_request(:post, "#{base(account_id)}/agents", attributes)
  end

  def agent(account_id, agent_id)
    voice_request(:get, "#{base(account_id)}/agents/#{agent_id.to_i}")
  end

  def save_agent(account_id, agent_id, draft:, updated_at:)
    voice_request(:put, "#{base(account_id)}/agents/#{agent_id.to_i}", { draft: draft, updated_at: updated_at })
  end

  def delete_agent(account_id, agent_id)
    voice_request(:delete, "#{base(account_id)}/agents/#{agent_id.to_i}")
  end

  def publish_agent(account_id, agent_id)
    voice_request(:post, "#{base(account_id)}/agents/#{agent_id.to_i}/publish")
  end

  def start_test(account_id, agent_id)
    voice_request(:post, "#{base(account_id)}/agents/#{agent_id.to_i}/tests")
  end

  def end_test(account_id, agent_id, call_id, seconds)
    voice_request(:post, "#{base(account_id)}/agents/#{agent_id.to_i}/tests/#{ERB::Util.url_encode(call_id)}/end", { seconds: seconds })
  end

  def calls(account_id, filters)
    voice_request(:get, "#{base(account_id)}/calls?#{filters.compact_blank.to_query}")
  end

  def call(account_id, call_id)
    voice_request(:get, "#{base(account_id)}/calls/#{call_id.to_i}")
  end

  def add_number(account_id, attributes)
    path = attributes.key?(:account_sid) ? 'numbers/twilio' : 'numbers'
    voice_request(:post, "#{base(account_id)}/#{path}", attributes)
  end

  def assign_number(account_id, number_id, agent_id)
    voice_request(:put, "#{base(account_id)}/numbers/#{number_id.to_i}", { agent_id: agent_id })
  end

  def release_number(account_id, number_id)
    voice_request(:delete, "#{base(account_id)}/numbers/#{number_id.to_i}")
  end

  # One answer from the inbox, for the chosen agents to use on their next call.
  def teach(account_id, attributes)
    voice_request(:post, "#{base(account_id)}/teach", attributes)
  end

  private

  def base(account_id)
    "/internal/accounts/#{account_id}/voice"
  end

  # Like import_timeout: give up just before rack-timeout would end the request with an error page.
  def voice_request(method, path, body = nil)
    timeout = [VOICE_TIMEOUT_SECONDS, ENV.fetch('RACK_TIMEOUT_SERVICE_TIMEOUT', 15).to_i - 1].min
    request(method, path, body, keep_not_found: true, timeout: timeout)
  end
end
