require 'rails_helper'

RSpec.describe 'Telling the agent service whose token it has', type: :request do
  let(:resource) { 'https://agent.example.com/mcp' }
  let(:service_key) { 'k' * 40 }
  let(:env) { { MAGPIE_MCP_URL: resource, MAGPIE_AGENT_KEY: service_key } }
  let(:user) { create(:user, name: 'Ada') }
  let(:account) { create(:account, name: 'Capybaroar') }
  let!(:account_user) { create(:account_user, user: user, account: account, role: :administrator) }
  let(:client) do
    Doorkeeper::Application.create!(
      name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: 'http://localhost/callback',
      scopes: Magpie::McpOauth::SCOPES.join(' '), confidential: false, client_id_metadata_materialized_at: Time.current
    )
  end
  let(:access_token) { create_token }

  around { |example| with_modified_env(env) { example.run } }

  def create_token(**attributes)
    Doorkeeper::AccessToken.create!(
      application: client, resource_owner_id: user.id, scopes: 'magpie:read', expires_in: 3600, resource: resource, **attributes
    )
  end

  def get_session(token: access_token.plaintext_token, authorization: "Bearer #{service_key}", ip: '127.0.0.1')
    get '/internal/mcp/session', headers: { 'Authorization' => authorization, 'X-Mcp-Token' => token }.compact, env: { 'REMOTE_ADDR' => ip }
  end

  def refresh(old)
    post '/oauth/token', params: {
      grant_type: 'refresh_token', client_id: client.uid, refresh_token: old.plaintext_refresh_token, resource: resource
    }
  end

  def account_names
    get_session
    response.parsed_body['accounts'].pluck('name')
  end

  it 'answers the person and their accounts' do
    get_session

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq(
      'user' => { 'id' => user.id, 'name' => 'Ada' },
      'client_name' => 'Claude Code',
      'scopes' => ['magpie:read'],
      'accounts' => [{ 'id' => account.id, 'name' => 'Capybaroar' }]
    )
    expect(response.headers['Set-Cookie']).to be_nil
  end

  it "leaves out accounts they can't manage" do
    create(:account_user, user: user, account: create(:account), role: :agent)
    create(:account_user, user: user, account: create(:account, status: :suspended), role: :administrator)
    create(:account_user, user: user, account: create(:account, enforce_mfa: true), role: :administrator)

    expect(account_names).to eq(['Capybaroar'])
  end

  it 'follows a role change right away' do
    expect(account_names).to eq(['Capybaroar'])

    account_user.update!(role: :agent)
    expect(account_names).to eq([])
  end

  it 'refuses a bad token' do
    bad_tokens = [
      create_token(created_at: 2.hours.ago).plaintext_token,
      create_token(revoked_at: 1.minute.ago).plaintext_token,
      create_token(resource: 'https://other.example.com/mcp').plaintext_token,
      'unknown',
      nil
    ]

    bad_tokens.each do |token|
      get_session(token: token)
      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq('error' => 'invalid_token')
    end
  end

  it 'refuses a bad service key before it looks at the token' do
    allow(Magpie::McpConnection).to receive(:find)

    ['Bearer wrong', service_key, nil].each do |authorization|
      get_session(authorization: authorization)
      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq('error' => 'invalid_service_key')
    end
    [nil, ''].each do |blank_key|
      with_modified_env(MAGPIE_AGENT_KEY: blank_key) { get_session(authorization: 'Bearer ') }
      expect(response).to have_http_status(:unauthorized)
    end
    expect(Magpie::McpConnection).not_to have_received(:find)
  end

  it "doesn't accept a dashboard session in place of the two keys" do
    get '/internal/mcp/session', headers: user.create_new_auth_token

    expect(response).to have_http_status(:unauthorized)
  end

  it 'ends the old refresh token once the new access token is used' do
    old = create_token(use_refresh_token: true)
    refresh(old)
    expect(response).to have_http_status(:ok)
    expect(old.reload).not_to be_refresh_token_revoked

    get_session(token: response.parsed_body['access_token'])
    expect(response).to have_http_status(:ok)

    refresh(old)
    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body['error']).to eq('invalid_grant')
  end

  it 'takes the token off the request, so an error report leaves it out' do
    get_session

    expect(request.env.values).not_to include(access_token.plaintext_token)
  end

  it 'is off without MAGPIE_MCP_URL' do
    with_modified_env(MAGPIE_MCP_URL: nil) { get_session }

    expect(response).to have_http_status(:not_found)
  end

  describe 'the limit for one connection' do
    # Rack::Attack only runs in production, and never for 127.0.0.1. It counts in memory here, because MockRedis can't.
    let(:agent_ip) { '203.0.113.7' }
    let(:log) { StringIO.new }
    let(:log_copy) { ActiveSupport::Logger.new(log) }

    around do |example|
      redis_store = Rack::Attack.cache.store
      Rack::Attack.cache.store = ActiveSupport::Cache::MemoryStore.new
      Rack::Attack.enabled = true
      Rails.logger.broadcast_to(log_copy)
      freeze_time { example.run }
    ensure
      Rails.logger.stop_broadcasting_to(log_copy)
      Rack::Attack.enabled = false
      Rack::Attack.cache.store = redis_store
    end

    it 'slows down one connection and keeps its token out of the logs' do
      120.times { get_session(ip: agent_ip) }
      expect(response).to have_http_status(:ok)

      get_session(ip: agent_ip)
      expect(response).to have_http_status(:too_many_requests)

      get_session(token: create_token.plaintext_token, ip: agent_ip)
      expect(response).to have_http_status(:ok)

      expect(log.string).to include('[Rack::Attack][Blocked]', 'GET "/internal/mcp/session"')
      expect(log.string).not_to include(access_token.plaintext_token)
    end
  end
end
