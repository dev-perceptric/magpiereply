# A person, Ada, whose AI app may use every scope, and the agent service that asks on her behalf.
RSpec.shared_context 'with an MCP connection' do
  let(:service_key) { 'k' * 40 }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) do
    { MAGPIE_MCP_URL: 'https://agent.example.com/mcp', MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: service_key,
      FRONTEND_URL: 'https://app.example.com' }
  end
  let(:user) { create(:user, name: 'Ada') }
  let(:scopes) { Magpie::McpOauth::SCOPES.join(' ') }
  let(:access_token) do
    client = Doorkeeper::Application.create!(
      name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: 'http://localhost/callback',
      scopes: Magpie::McpOauth::SCOPES.join(' '), confidential: false, client_id_metadata_materialized_at: Time.current
    )
    Doorkeeper::AccessToken.create!(
      application: client, resource_owner_id: user.id, scopes: scopes, expires_in: 3600, resource: ENV.fetch('MAGPIE_MCP_URL')
    )
  end
  let(:mcp_headers) { { 'Authorization' => "Bearer #{service_key}", 'X-Mcp-Token' => access_token.plaintext_token } }
  let(:json) { { 'Content-Type' => 'application/json' } }

  around { |example| with_modified_env(env) { example.run } }

  def stub_connect
    addresses = { hook_url: 'https://agent.example.com/hooks/magpie/h', panel_url: 'https://agent.example.com/panel/p' }
    stub_request(:post, %r{\A#{agent_url}/internal/accounts/\d+/connect\z}).to_return(status: 200, headers: json, body: addresses.to_json)
  end

  def stub_state(connected:)
    stub_request(:get, %r{\A#{agent_url}/internal/accounts/\d+\z}).to_return(status: 200, headers: json, body: { connected: connected }.to_json)
  end

  # As if another request was connecting the account and never finished.
  def while_connecting(account, &)
    stub_const('Magpie::McpAccountConnector::LOCK_ATTEMPTS', 2)
    key = format(Redis::Alfred::MAGPIE_MCP_CONNECT_LOCK, account_id: account.id)
    Redis::LockManager.new.with_lock(key, 1.minute, &)
  end

  def connected_account(name)
    create(:account, name: name).tap do |account|
      create(:account_user, user: user, account: account, role: :administrator)
      create(:agent_bot, account: account, name: Magpie::AiAgent::BOT_NAME)
    end
  end
end
