require 'rails_helper'

RSpec.describe 'Connected AI apps API', type: :request do
  let(:resource) { 'https://agent.example.com/mcp' }
  let(:service_key) { 'k' * 40 }
  let(:env) { { MAGPIE_MCP_URL: resource, MAGPIE_AGENT_KEY: service_key } }
  let(:account) { create(:account) }
  let(:user) { create(:user, account: account) }
  let(:other_user) { create(:user, account: account) }
  let(:auth_headers) { user.create_new_auth_token }
  let(:claude) { create_app('Claude Code') }

  around { |example| with_modified_env(env) { example.run } }

  def create_app(name, host: 'claude.ai')
    Doorkeeper::Application.create!(
      name: "#{host}: #{name}", uid: "https://#{host}/#{name.parameterize}", redirect_uri: 'http://localhost/callback',
      scopes: Magpie::McpOauth::SCOPES.join(' '), confidential: false, client_id_metadata_materialized_at: Time.current
    )
  end

  def create_token(client: claude, user: self.user, **attributes)
    Doorkeeper::AccessToken.create!(
      application: client, resource_owner_id: user.id, scopes: 'magpie:read', expires_in: 3600, resource: resource,
      use_refresh_token: true, **attributes
    )
  end

  def create_code(client: claude, user: self.user)
    Doorkeeper::AccessGrant.create!(
      application: client, resource_owner_id: user.id, scopes: 'magpie:read', expires_in: 600, redirect_uri: 'http://localhost/callback',
      resource: resource, code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256'
    )
  end

  def refresh(refresh_token)
    post '/oauth/token', params: { grant_type: 'refresh_token', client_id: claude.uid, refresh_token: refresh_token, resource: resource }
    response.parsed_body
  end

  def use_token(token)
    get '/internal/mcp/session', headers: { 'Authorization' => "Bearer #{service_key}", 'X-Mcp-Token' => token }
  end

  def connections(headers: auth_headers)
    get '/api/v1/profile/mcp_connections', headers: headers, as: :json
    response.parsed_body['connections']
  end

  def disconnect(id, headers: auth_headers)
    delete "/api/v1/profile/mcp_connections/#{id}", headers: headers, as: :json
  end

  describe 'GET /api/v1/profile/mcp_connections' do
    it 'lists each app once, and nobody else\'s' do
      freeze_time
      create_token(created_at: 2.days.ago)
      create_token(created_at: 1.hour.ago)
      cursor = create_app('Cursor', host: 'cursor.com')
      create_token(client: cursor, created_at: 1.day.ago)
      create_token(client: create_app('Codex'), user: other_user)

      get '/api/v1/profile/mcp_connections', headers: auth_headers, as: :json

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq(
        'enabled' => true,
        'url' => resource,
        'connections' => [
          { 'id' => claude.id, 'name' => 'Claude Code', 'host' => 'claude.ai', 'connected_at' => 2.days.ago.as_json },
          { 'id' => cursor.id, 'name' => 'Cursor', 'host' => 'cursor.com', 'connected_at' => 1.day.ago.as_json }
        ]
      )
    end

    it 'leaves out apps that can no longer get in' do
      create_token(revoked_at: 1.minute.ago)
      create_token(client: create_app('Ended'), created_at: 2.hours.ago, use_refresh_token: false)
      create_code(client: create_app('Asked'))

      expect(connections).to eq([])
    end

    it 'keeps an app that can still get a new token, or whose token still works' do
      create_token(created_at: 2.hours.ago)
      no_refresh = create_app('No refresh')
      create_token(client: no_refresh, use_refresh_token: false)

      expect(connections.pluck('id')).to contain_exactly(claude.id, no_refresh.id)
    end

    it 'remembers when the app was connected, however often its token changes' do
      refresh_token = create_token(created_at: 3.days.ago).plaintext_refresh_token
      connected_at = connections.first['connected_at']

      2.times do
        answer = refresh(refresh_token)
        use_token(answer['access_token'])
        expect(response).to have_http_status(:ok)
        refresh_token = answer['refresh_token']
      end
      Doorkeeper::AccessToken.where.not(revoked_at: nil).delete_all

      expect(connections.first['connected_at']).to eq(connected_at)
    end

    it 'starts a new date when the app is connected again' do
      create_token(created_at: 3.days.ago)
      disconnect(claude.id)
      create_token(created_at: 1.hour.ago)

      expect(connections.first['connected_at'].to_time).to be_within(1.minute).of(1.hour.ago)
    end

    it 'asks the database once for the connections, however many there are' do
      3.times { |number| create_token(client: create_app("App #{number}")) }
      auth_headers

      queries = []
      subscriber = ActiveSupport::Notifications.subscribe('sql.active_record') { |*, payload| queries << payload[:sql] }
      connections
      ActiveSupport::Notifications.unsubscribe(subscriber)

      expect(queries.grep(/FROM "oauth_/).size).to eq(2)
    end

    it 'says so when signing in is off' do
      create_token
      with_modified_env(MAGPIE_MCP_URL: nil) { connections }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq('enabled' => false, 'url' => nil, 'connections' => [])
    end

    it 'returns 401 without auth' do
      get '/api/v1/profile/mcp_connections', as: :json

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'DELETE /api/v1/profile/mcp_connections/:id' do
    it "ends this person's tokens and unused codes for this app only" do
      tokens = [create_token, create_token(created_at: 2.hours.ago)]
      code = create_code
      kept = [
        create_token(client: create_app('Cursor')), create_code(client: create_app('Codex')),
        create_token(user: other_user), create_code(user: other_user)
      ]

      disconnect(claude.id)

      expect(response).to have_http_status(:ok)
      expect([*tokens, code].map(&:reload)).to all(be_revoked)
      expect(kept.map(&:reload).map(&:revoked?)).to all(be(false))
      expect(connections.pluck('name')).to eq(['Cursor'])
    end

    it 'stops the app right away' do
      token = create_token
      use_token(token.plaintext_token)
      expect(response).to have_http_status(:ok)

      disconnect(claude.id)

      use_token(token.plaintext_token)
      expect(response).to have_http_status(:unauthorized)
      expect(refresh(token.plaintext_refresh_token)['error']).to eq('invalid_grant')
    end

    it 'ends a code that is still waiting to be used' do
      code = create_code
      disconnect(claude.id)

      expect(response).to have_http_status(:ok)
      expect(code.reload).to be_revoked
    end

    it "answers 404 for another person's connection and for one that has ended" do
      token = create_token(user: other_user)
      disconnect(claude.id)
      expect(response).to have_http_status(:not_found)
      expect(token.reload).not_to be_revoked

      create_token(revoked_at: 1.minute.ago)
      disconnect(claude.id)
      expect(response).to have_http_status(:not_found)
    end

    it 'answers 404 when signing in is off' do
      token = create_token
      with_modified_env(MAGPIE_MCP_URL: nil) { disconnect(claude.id) }

      expect(response).to have_http_status(:not_found)
      expect(token.reload).not_to be_revoked
    end

    it 'returns 401 without auth' do
      disconnect(claude.id, headers: {})

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'with a personal API token' do
    let(:personal_token) { { api_access_token: user.access_token.token } }

    it 'works as it does for sessions' do
      create_token

      expect(connections(headers: personal_token).pluck('id')).to eq([claude.id])
    end

    it 'is refused while the person still has to turn on MFA' do
      # It's off on an installation without encryption keys, such as CI.
      allow(Chatwoot).to receive(:mfa_enabled?).and_return(true)
      account.update!(enforce_mfa: true)
      token = create_token

      connections(headers: personal_token)
      expect(response).to have_http_status(:forbidden)
      disconnect(claude.id, headers: personal_token)
      expect(response).to have_http_status(:forbidden)
      expect(token.reload).not_to be_revoked
    end
  end
end
