require 'rails_helper'

RSpec.describe 'Asking a person before an AI app connects', type: :request do
  let(:resource) { 'https://agent.example.com/mcp' }
  let(:issuer) { 'https://app.example.com' }
  let(:account) { create(:account, name: 'Acme') }
  let(:user) { create(:user, account: account, role: :administrator) }
  let(:dashboard_session) { user.create_new_auth_token }
  let(:personal_token) { { api_access_token: user.access_token.token } }
  let(:redirect_uri) { 'http://localhost:33418/callback' }
  # A client we registered ourselves, so its metadata document isn't fetched.
  let(:client) do
    Doorkeeper::Application.create!(
      name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: redirect_uri,
      scopes: Magpie::McpOauth::SCOPES.join(' '), confidential: false
    )
  end
  let(:consent) do
    { client_id: client.uid, redirect_uri: redirect_uri, response_type: 'code', scope: 'magpie:read magpie:suggest', state: 'a&b=c',
      resource: resource, code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256' }
  end

  around { |example| with_modified_env(MAGPIE_MCP_URL: resource) { example.run } }

  # Doorkeeper reads its issuer from FRONTEND_URL at boot, which specs don't set.
  before { allow(Doorkeeper.config).to receive(:issuer).and_return(issuer) }

  def answer_params
    Rack::Utils.parse_query(URI.parse(response.parsed_body['redirect_uri']).query)
  end

  describe 'GET /oauth/authorize' do
    it 'sends a browser to the consent page with the same query, without signing in' do
      query = 'client_id=https%3A%2F%2Fclaude.ai%2Fx&state=a%26b%3Dc&scope=magpie:read+magpie:suggest&resource=one&resource=two'

      get "/oauth/authorize?#{query}"

      expect(response).to have_http_status(:found)
      expect(response.location).to eq("http://www.example.com/app/oauth/authorize?#{query}")
    end

    it 'asks again when the person already has a connection' do
      Doorkeeper::AccessToken.create!(application: client, resource_owner_id: user.id, scopes: consent[:scope], resource: resource)

      get '/oauth/authorize', params: consent, headers: dashboard_session

      expect(response.location).to start_with('http://www.example.com/app/oauth/authorize?')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  describe 'GET /app/oauth/authorize' do
    before { get '/app/oauth/authorize', params: consent }

    it "can't be shown in a frame on another site" do
      expect(response).to have_http_status(:ok)
      expect(response.headers['X-Frame-Options']).to eq('SAMEORIGIN')
    end

    it 'loads the dashboard, which has the consent page, and not the sign-in pages' do
      expect(response.body).to include('/assets/dashboard-')
      expect(response.body).not_to include('/assets/v3app-')
    end
  end

  describe 'GET /oauth/authorize/details' do
    it 'describes the request' do
      create(:account_user, user: user, account: create(:account, name: 'Only an agent here'), role: :agent)

      get '/oauth/authorize/details', params: consent, headers: dashboard_session

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to eq(
        'client' => { 'name' => 'Claude Code', 'host' => 'claude.ai' },
        'redirect_host' => 'localhost',
        'scopes' => %w[magpie:read magpie:suggest],
        'accounts' => [{ 'id' => account.id, 'name' => 'Acme' }]
      )
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'still only describes the request when the person already has a connection' do
      Doorkeeper::AccessToken.create!(application: client, resource_owner_id: user.id, scopes: consent[:scope], resource: resource)

      get '/oauth/authorize/details', params: consent, headers: dashboard_session

      expect(response.parsed_body.keys).to eq(%w[client redirect_host scopes accounts])
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'says what is wrong with another resource' do
      get '/oauth/authorize/details', params: consent.merge(resource: 'https://evil.example/mcp'), headers: dashboard_session

      expect(response).to have_http_status(:bad_request)
      expect(response.parsed_body['error']).to eq('invalid_target')
    end
  end

  describe 'who can answer' do
    it 'needs a dashboard session' do
      [{}, personal_token].each do |headers|
        get '/oauth/authorize/details', params: consent, headers: headers
        expect(response).to have_http_status(:unauthorized)
        post '/oauth/authorize', params: consent, headers: headers
        expect(response).to have_http_status(:unauthorized)
        delete '/oauth/authorize', params: consent, headers: headers
        expect(response).to have_http_status(:unauthorized)
      end
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  describe 'POST /oauth/authorize' do
    it 'gives a code' do
      post '/oauth/authorize', params: consent, headers: dashboard_session

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body['status']).to eq('redirect')
      expect(response.parsed_body['redirect_uri']).to start_with("#{redirect_uri}?")
      expect(answer_params).to match('code' => be_present, 'state' => 'a&b=c', 'iss' => issuer)
      expect(Doorkeeper::AccessGrant.sole).to have_attributes(resource_owner_id: user.id, resource: resource)
    end

    it 'can put the code in the query or the fragment of the return address' do
      post '/oauth/authorize', params: consent.merge(response_mode: 'query'), headers: dashboard_session
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body['redirect_uri']).to start_with("#{redirect_uri}?code=")

      post '/oauth/authorize', params: consent.merge(response_mode: 'fragment'), headers: dashboard_session
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body['redirect_uri']).to start_with("#{redirect_uri}#code=")
    end

    it 'refuses another resource' do
      post '/oauth/authorize', params: consent.merge(resource: 'https://evil.example/mcp'), headers: dashboard_session

      expect(answer_params).to include('error' => 'invalid_target')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'refuses a missing resource' do
      post '/oauth/authorize', params: consent.except(:resource), headers: dashboard_session

      expect(answer_params).to include('error' => 'invalid_target')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'refuses a missing code challenge' do
      post '/oauth/authorize', params: consent.except(:code_challenge), headers: dashboard_session

      expect(answer_params).to include('error' => 'invalid_request')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  describe 'DELETE /oauth/authorize' do
    it 'says no' do
      delete '/oauth/authorize', params: consent, headers: dashboard_session

      # The consent page expects this status.
      expect(response).to have_http_status(:bad_request)
      expect(response.parsed_body['status']).to eq('redirect')
      expect(response.parsed_body['redirect_uri']).to start_with("#{redirect_uri}?")
      expect(answer_params).to include('error' => 'access_denied', 'state' => 'a&b=c')
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end
  end

  describe 'a request nobody should be sent back from' do
    def expect_refusal(params, status, error)
      [[:get, '/oauth/authorize/details'], [:post, '/oauth/authorize'], [:delete, '/oauth/authorize']].each do |verb, path|
        public_send(verb, path, params: params, headers: dashboard_session)

        expect(response).to have_http_status(status)
        expect(response.parsed_body['error']).to eq(error)
        expect(response.parsed_body).not_to have_key('redirect_uri')
      end
      expect(Doorkeeper::AccessGrant.count).to eq(0)
    end

    it 'refuses an unregistered return address' do
      expect_refusal(consent.merge(redirect_uri: 'https://evil.example/callback'), :bad_request, 'invalid_redirect_uri')
    end

    it 'refuses form_post, which the consent page cannot send' do
      expect_refusal(consent.merge(response_mode: 'form_post'), :bad_request, 'unsupported_response_mode')
    end

    it 'refuses a blocked client without fetching its details' do
      blocked = stub_request(:any, /evil\.example/)

      expect_refusal(consent.merge(client_id: 'https://evil.example/client.json'), :unauthorized, 'invalid_client')
      expect(blocked).not_to have_been_requested
    end
  end

  it 'is off without MAGPIE_MCP_URL' do
    with_modified_env(MAGPIE_MCP_URL: nil) do
      get '/oauth/authorize/details', params: consent, headers: dashboard_session
      expect(response).to have_http_status(:not_found)
    end
  end
end
