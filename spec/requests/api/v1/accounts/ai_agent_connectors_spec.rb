require 'rails_helper'

RSpec.describe 'AI agent: connectors', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:connector) { { id: 3, name: 'Loyalty points', enabled: true } }
  let(:attributes) do
    {
      name: 'Loyalty points', purpose: 'Balance and tier', url: 'https://api.example.com/loyalty?email={{verified_email}}',
      auth: { kind: 'bearer', value: 'secret-key' }, fields: ['points', 'orders[].status'], email_field: 'email', enabled: true
    }
  end

  def as(user, method, path, params = nil)
    with_modified_env(**env) do
      public_send(method, path, params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  def answer(body, status: 200)
    { status: status, headers: json, body: body.to_json }
  end

  it 'lists the connectors' do
    stub_request(:get, "#{internal}/connectors").to_return(answer({ connectors: [connector] }))
    as(admin, :get, "#{base}/connectors")

    expect(response.parsed_body['connectors'].pluck('name')).to eq(['Loyalty points'])
    expect(response.parsed_body['teams']).to eq([])
  end

  it "saves a change with the team that approves it, and never another account's team" do
    team = create(:team, account: account)
    change = {
      name: 'Skip a box', purpose: 'Skipping a delivery', method: 'POST', url: 'https://api.example.com/boxes/{{box_number}}/skip',
      auth: { kind: 'none' }, inputs: [{ name: 'box_number', kind: 'number', ask: 'the box number' }], body: '{"box": "{{box_number}}"}',
      done_message: 'Skipped.', approver_team_id: team.id, enabled: true
    }
    created = stub_request(:post, "#{internal}/connectors").with(body: change).to_return(answer({ connector: connector }, status: 201))

    as(admin, :post, "#{base}/connectors", change)
    expect(response).to have_http_status(:created)
    as(admin, :post, "#{base}/connectors", change.merge(approver_team_id: create(:team).id))
    expect(response).to have_http_status(:not_found)
    expect(created).to have_been_requested.once
  end

  it 'creates and updates a connector with only the fields the agent knows' do
    created = stub_request(:post, "#{internal}/connectors").with(body: attributes).to_return(answer({ connector: connector }, status: 201))
    updated = stub_request(:put, "#{internal}/connectors/3").with(body: attributes).to_return(answer({ connector: connector }))

    as(admin, :post, "#{base}/connectors", attributes.merge(team_id: 9))
    expect(response).to have_http_status(:created)
    as(admin, :put, "#{base}/connectors/3", attributes.merge(team_id: 9))
    expect(response.parsed_body['connector']['id']).to eq(3)
    expect([created, updated]).to all(have_been_requested.once)
  end

  it 'turns a connector off and deletes it' do
    switched = stub_request(:patch, "#{internal}/connectors/3").with(body: { enabled: false }).to_return(answer({ connector: connector }))
    removed = stub_request(:delete, "#{internal}/connectors/3").to_return(answer({ status: 'removed' }))

    as(admin, :put, "#{base}/connectors/3/enabled", { enabled: false })
    expect(response).to have_http_status(:ok)
    as(admin, :delete, "#{base}/connectors/3")
    expect(response).to have_http_status(:no_content)
    expect([switched, removed]).to all(have_been_requested.once)
  end

  it "tests an address and passes on the agent's reason when it fails" do
    request = {
      url: attributes[:url], auth: { kind: 'none' }, inputs: [{ name: 'card', kind: 'text', ask: 'the card number' }],
      values: { card: '7' }, email: 'maya@example.com'
    }
    refused = answer({ error: 'The API refused the key (401).' }, status: 422)
    stub_request(:post, "#{internal}/connectors/test").with(body: request).to_return(answer({ fields: [{ path: 'points' }] }), refused)

    as(admin, :post, "#{base}/connectors/test", request)
    expect(response.parsed_body['fields']).to eq([{ 'path' => 'points' }])
    as(admin, :post, "#{base}/connectors/test", request)
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('The API refused the key (401).')
  end

  it "sets and tries HubSpot's lookups, and no other app's" do
    saved = stub_request(:put, "#{internal}/apps/hubspot/lookups").with(body: { enabled: ['contact'] }).to_return(answer({ enabled: ['contact'] }))
    lookup = { lookup: 'contact', email: 'maya@example.com' }
    stub_request(:post, "#{internal}/apps/hubspot/test").with(body: lookup).to_return(answer({ record: nil }))

    as(admin, :put, "#{base}/apps/hubspot/lookups", { enabled: ['contact'] })
    expect(saved).to have_been_requested.once
    as(admin, :post, "#{base}/apps/hubspot/test", lookup)
    expect(response.parsed_body).to eq('record' => nil)
    as(admin, :put, "#{base}/apps/stripe/lookups", { enabled: [] })
    expect(response).to have_http_status(:not_found)
  end

  it 'is for administrators only' do
    as(agent, :get, "#{base}/connectors")
    expect(response).to have_http_status(:unauthorized)
    as(agent, :post, "#{base}/connectors/test", { url: 'https://api.example.com' })
    expect(response).to have_http_status(:unauthorized)
  end
end
