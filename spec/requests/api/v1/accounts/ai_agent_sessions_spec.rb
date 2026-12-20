require 'rails_helper'

RSpec.describe 'Settings: AI agent sessions', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:json) { { 'Content-Type' => 'application/json' } }

  def get_as(user, path, params = {})
    with_modified_env(**env) { get "#{base}#{path}", params: params, headers: user.create_new_auth_token }
  end

  it 'passes the filters on and drops unknown keys' do
    stub = stub_request(:get, "#{internal}/sessions")
           .with(query: { 'channel' => 'chat', 'outcome' => 'open', 'min_cost' => '0.5', 'q' => 'refund' })
           .to_return(status: 200, headers: json, body: { sessions: [{ conversation_id: 9, cost_usd: '0.01200' }] }.to_json)
    get_as(admin, '/sessions', channel: 'chat', outcome: 'open', min_cost: '0.5', q: 'refund', team_id: '3', sort: 'x')

    expect(stub).to have_been_requested.once
    expect(response.parsed_body).to eq('sessions' => [{ 'conversation_id' => 9, 'cost_usd' => '0.01200' }])
  end

  it 'shows the turns of one conversation' do
    stub_request(:get, "#{internal}/sessions/9")
      .to_return(status: 200, headers: json, body: { conversation_id: 9, turns: [{ id: 1 }] }.to_json)
    get_as(admin, '/sessions/9')

    expect(response.parsed_body).to eq('conversation_id' => 9, 'turns' => [{ 'id' => 1 }])
  end

  it 'passes a 404 for a conversation with no turns on as a 404' do
    stub_request(:get, "#{internal}/sessions/9").to_return(status: 404, headers: json, body: { error: 'not found' }.to_json)
    get_as(admin, '/sessions/9')

    expect(response).to have_http_status(:not_found)
    expect(response.parsed_body['error']).to eq('not found')
  end

  it 'passes a 400 from the agent service on as a 400' do
    stub_request(:get, "#{internal}/sessions").with(query: { 'from' => 'nope' })
                                              .to_return(status: 400, headers: json, body: { error: 'invalid request' }.to_json)
    get_as(admin, '/sessions', from: 'nope')

    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body['error']).to eq('invalid request')
  end

  it 'refuses an agent who is not an administrator' do
    get_as(agent, '/sessions')

    expect(response).to have_http_status(:unauthorized)
  end
end
