require 'rails_helper'

RSpec.describe 'AI Agent MCP keys', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account, display_name: 'Priya Shah', email: 'priya@example.com') }
  let(:agent) { create(:user, account: account, role: :agent, email: 'sam@example.com') }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent/mcp_keys" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/ai/mcp_keys" }
  let(:json) { { 'Content-Type' => 'application/json' } }

  def call(method, path = '', body = nil, user: admin)
    with_modified_env(**env) { public_send(method, "#{base}#{path}", params: body, headers: user.create_new_auth_token, as: :json) }
  end

  it 'lists, creates and revokes keys' do
    stub_request(:get, internal).to_return(status: 200, headers: json, body: { keys: [{ id: 4, name: 'Laptop' }] }.to_json)
    call(:get)
    expect(response.parsed_body).to eq('keys' => [{ 'id' => 4, 'name' => 'Laptop' }])

    create_key = stub_request(:post, internal).with(body: { name: 'Laptop', by: 'Priya Shah', days: 30, access: 'read' })
                                              .to_return(status: 201, headers: json, body: { key: { id: 4 }, secret: 'mr_mcp_x', url: 'u' }.to_json)
    call(:post, '', { name: ' Laptop ', days: 30, access: 'read' })
    expect(create_key).to have_been_requested.once
    expect(response).to have_http_status(:created)
    expect(response.parsed_body['secret']).to eq('mr_mcp_x')
    expect(response.headers['Cache-Control']).to include('no-store')

    stub_request(:delete, "#{internal}/4").with(body: { by: 'Priya Shah' }).to_return(status: 200, headers: json, body: { status: 'revoked' }.to_json)
    call(:delete, '/4')
    expect(response).to have_http_status(:ok)
  end

  it 'refuses a missing or long name before calling the agent' do
    ['', ' ', 'a' * 61, '😀' * 31, ['x']].each do |name|
      call(:post, '', { name: name })
      expect(response).to have_http_status(:unprocessable_entity)
    end
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end

  it "passes the key limit and a key that's gone on with the agent's sentence" do
    stub_request(:post, internal).to_return(status: 409, headers: json, body: { error: 'You can have 5 keys. Revoke one to make another.' }.to_json)
    call(:post, '', { name: 'Sixth' })
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('You can have 5 keys. Revoke one to make another.')

    stub_request(:delete, "#{internal}/4").to_return(status: 404, headers: json, body: { error: 'That key was already revoked.' }.to_json)
    call(:delete, '/4')
    expect(response).to have_http_status(:not_found)
    expect(response.parsed_body['error']).to eq('That key was already revoked.')
  end

  it 'refuses an agent who is not an administrator' do
    call(:get, user: agent)

    expect(response).to have_http_status(:unauthorized)
  end
end
