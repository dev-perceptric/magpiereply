# The Connectors page's side of the agent service: a team's own APIs, and the lookups of apps such as HubSpot.
class Magpie::ConnectorsClient < Magpie::AgentClient
  # A test waits for the other service's own answer.
  TEST_TIMEOUT_SECONDS = 45

  def connectors(account_id)
    request(:get, "/internal/accounts/#{account_id}/connectors")['connectors']
  end

  def create_connector(account_id, attributes)
    request(:post, "/internal/accounts/#{account_id}/connectors", attributes)['connector']
  end

  def update_connector(account_id, connector_id, attributes)
    request(:put, "/internal/accounts/#{account_id}/connectors/#{connector_id.to_i}", attributes)['connector']
  end

  def set_connector_enabled(account_id, connector_id, enabled)
    request(:patch, "/internal/accounts/#{account_id}/connectors/#{connector_id.to_i}", { enabled: enabled })['connector']
  end

  def remove_connector(account_id, connector_id)
    request(:delete, "/internal/accounts/#{account_id}/connectors/#{connector_id.to_i}")
  end

  # The fields the API answers with for one customer, before anything is saved.
  def test_connector(account_id, attributes)
    request(:post, "/internal/accounts/#{account_id}/connectors/test", attributes, timeout: test_timeout)['fields']
  end

  def set_app_lookups(account_id, provider, enabled)
    request(:put, "/internal/accounts/#{account_id}/apps/#{provider}/lookups", { enabled: enabled })
  end

  def test_app(account_id, provider, lookup:, email:)
    request(:post, "/internal/accounts/#{account_id}/apps/#{provider}/test", { lookup: lookup, email: email }, timeout: test_timeout)
  end

  private

  # Like import_timeout: give up just before rack-timeout would end the request with an error page.
  def test_timeout
    [TEST_TIMEOUT_SECONDS, ENV.fetch('RACK_TIMEOUT_SERVICE_TIMEOUT', 15).to_i - 1].min
  end
end
