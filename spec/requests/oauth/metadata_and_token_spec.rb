require 'rails_helper'

RSpec.describe 'OAuth server for AI apps', type: :request do
  let(:resource) { 'https://agent.example.com/mcp' }
  let(:env) { { MAGPIE_MCP_URL: resource, FRONTEND_URL: 'https://app.example.com' } }
  let(:user) { create(:user) }
  let(:redirect_uri) { 'http://localhost:33418/callback' }
  let(:code_verifier) { SecureRandom.urlsafe_base64(48) }
  let(:code_challenge) { Base64.urlsafe_encode64(Digest::SHA256.digest(code_verifier), padding: false) }
  let(:scopes) { Magpie::McpOauth::SCOPES.join(' ') }
  let(:client) do
    Doorkeeper::Application.create!(
      name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: redirect_uri,
      scopes: scopes, confidential: false, client_id_metadata_materialized_at: Time.current
    )
  end
  let(:grant) do
    Doorkeeper::AccessGrant.create!(
      application: client, resource_owner_id: user.id, redirect_uri: redirect_uri, expires_in: 600, scopes: scopes,
      code_challenge: code_challenge, code_challenge_method: 'S256', resource: resource
    )
  end

  around { |example| with_modified_env(env) { example.run } }

  def trade_code(params = {})
    post '/oauth/token', params: {
      grant_type: 'authorization_code', client_id: client.uid, code: grant.plaintext_token,
      redirect_uri: redirect_uri, code_verifier: code_verifier, resource: resource
    }.merge(params)
    response.parsed_body
  end

  def refresh(refresh_token)
    post '/oauth/token', params: { grant_type: 'refresh_token', client_id: client.uid, refresh_token: refresh_token, resource: resource }
    response.parsed_body
  end

  # What a protected endpoint does with the token it's sent.
  def use_access_token(access_token)
    Doorkeeper.authenticate(ActionDispatch::TestRequest.create('HTTP_AUTHORIZATION' => "Bearer #{access_token}"))
  end

  describe 'GET /.well-known/oauth-authorization-server' do
    # Doorkeeper reads the issuer once, at boot, so boot its settings again with this example's environment.
    around do |example|
      initializer = Rails.root.join('config/initializers/doorkeeper.rb')
      booted_issuer = Doorkeeper.config.issuer
      load initializer
      example.run
    ensure
      with_modified_env(FRONTEND_URL: booted_issuer) { load initializer }
    end

    it 'describes the server' do
      get '/.well-known/oauth-authorization-server'

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to include(
        'issuer' => 'https://app.example.com',
        'code_challenge_methods_supported' => ['S256'],
        'client_id_metadata_document_supported' => true,
        'response_modes_supported' => %w[query fragment],
        'scopes_supported' => %w[magpie:read magpie:suggest magpie:manage]
      )
      expect(response.parsed_body['token_endpoint_auth_methods_supported']).to include('none')
      expect(response.parsed_body).not_to have_key('introspection_endpoint')
      expect(Magpie::McpOauth::SCOPES).to eq(response.parsed_body['scopes_supported'])
    end
  end

  describe 'POST /oauth/token' do
    it 'trades a code for a token and stores only its hash' do
      answer = trade_code

      expect(response).to have_http_status(:ok)
      expect(answer).to include('expires_in' => 3600, 'refresh_token' => be_present, 'scope' => scopes)
      stored = Doorkeeper::AccessToken.find_by!(resource_owner_id: user.id)
      expect(stored.resource).to eq(resource)
      expect(stored.token).not_to eq(answer['access_token'])
      expect(stored.refresh_token).not_to eq(answer['refresh_token'])
    end

    it 'refuses a wrong code_verifier' do
      answer = trade_code(code_verifier: SecureRandom.urlsafe_base64(48))

      expect(response).to have_http_status(:bad_request)
      expect(answer['error']).to eq('invalid_grant')
    end

    it 'refuses a token for another resource' do
      answer = trade_code(resource: 'https://other.example.com/mcp')

      expect(response).to have_http_status(:bad_request)
      expect(answer['error']).to eq('invalid_target')
    end

    it 'changes the refresh token on use' do
      first = trade_code
      second = refresh(first['refresh_token'])
      expect(response).to have_http_status(:ok)
      expect(second['refresh_token']).to be_present
      expect(second['refresh_token']).not_to eq(first['refresh_token'])

      expect(use_access_token(second['access_token'])).to be_accessible
      answer = refresh(first['refresh_token'])
      expect(response).to have_http_status(:bad_request)
      expect(answer['error']).to eq('invalid_grant')
    end
  end

  describe 'POST /oauth/authorize' do
    # An app we registered ourselves, so its metadata document isn't fetched.
    let(:client) { Doorkeeper::Application.create!(name: 'Test app', redirect_uri: redirect_uri, scopes: scopes, confidential: false) }
    let(:consent) do
      { client_id: client.uid, redirect_uri: redirect_uri, response_type: 'code', scope: scopes, resource: resource,
        code_challenge: code_challenge, code_challenge_method: 'S256' }
    end

    it 'gives a code to a person signed in to the dashboard' do
      post '/oauth/authorize', params: consent, headers: user.create_new_auth_token

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body['redirect_uri']).to start_with("#{redirect_uri}?code=")
      expect(Doorkeeper::AccessGrant.find_by!(application: client).resource_owner_id).to eq(user.id)
    end

    it 'refuses a personal API token' do
      post '/oauth/authorize', params: consent, headers: { api_access_token: user.access_token.token }

      expect(response).to have_http_status(:unauthorized)
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'refuses a plain code challenge' do
      post '/oauth/authorize', params: consent.merge(code_challenge_method: 'plain'), headers: user.create_new_auth_token

      expect(response.parsed_body['redirect_uri']).to include('error=invalid_code_challenge_method&')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  context 'without MAGPIE_MCP_URL' do
    let(:env) { { MAGPIE_MCP_URL: nil } }

    it 'is off' do
      get '/.well-known/oauth-authorization-server'
      expect(response).to have_http_status(:not_found)
      get '/oauth/authorize'
      expect(response).to have_http_status(:not_found)
      post '/oauth/token'
      expect(response).to have_http_status(:not_found)
    end
  end

  describe 'the end of a connection' do
    it 'revokes every token and unused code when the password changes' do
      answer = trade_code
      unused_code = Doorkeeper::AccessGrant.create!(
        application: client, resource_owner_id: user.id, redirect_uri: redirect_uri, expires_in: 600, scopes: scopes
      )
      someone_else = Doorkeeper::AccessToken.create!(application: client, resource_owner_id: create(:user).id, scopes: scopes)

      user.update!(password: 'NewPassword1!')

      expect(Doorkeeper::AccessToken.where(resource_owner_id: user.id)).to all(be_revoked)
      expect(unused_code.reload).to be_revoked
      expect(someone_else.reload).not_to be_revoked
      expect(refresh(answer['refresh_token'])['error']).to eq('invalid_grant')
    end

    it 'keeps tokens when something else about the person changes' do
      trade_code
      user.update!(name: 'New name')

      expect(Doorkeeper::AccessToken.find_by!(resource_owner_id: user.id)).not_to be_revoked
    end

    it 'deletes tokens and codes with the person' do
      trade_code
      user.destroy!

      expect(Doorkeeper::AccessToken.count).to eq(0)
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  describe 'Magpie::McpOauth' do
    it 'allows only https clients on a listed host' do
      expect(Magpie::McpOauth.allowed_client?('https://claude.ai/oauth/claude-code-client-metadata')).to be(true)
      expect(Magpie::McpOauth.allowed_client?('https://claude.ai.evil.com/x')).to be(false)
      expect(Magpie::McpOauth.allowed_client?('http://claude.ai/x')).to be(false)
      expect(Magpie::McpOauth.allowed_client?('not a url')).to be(false)
    end

    it 'reads the allowed hosts from MCP_CLIENT_HOSTS' do
      with_modified_env(MCP_CLIENT_HOSTS: 'claude.ai, chatgpt.com') do
        expect(Magpie::McpOauth.allowed_client?('https://chatgpt.com/client.json')).to be(true)
      end
    end
  end
end
