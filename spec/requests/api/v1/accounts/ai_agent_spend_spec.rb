require 'rails_helper'

RSpec.describe 'Settings: AI agent spend and caps', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }
  let(:json) { { 'Content-Type' => 'application/json' } }

  def send_as(user, method, path, params = {})
    with_modified_env(**env) { public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json) }
  end

  it 'passes the number of days on' do
    stub = stub_request(:get, "#{internal}/spend").with(query: { 'days' => '90' })
                                                  .to_return(status: 200, headers: json, body: { month: { cost_usd: '2.00000' } }.to_json)
    send_as(admin, :get, '/spend', days: 90)

    expect(stub).to have_been_requested.once
    expect(response.parsed_body).to eq('month' => { 'cost_usd' => '2.00000' })
  end

  it 'sends both caps' do
    stub = stub_request(:put, "#{internal}/caps").with(body: { monthly_cap_usd: 50, conversation_cap_usd: 1.5 }.to_json)
                                                 .to_return(status: 200, headers: json, body: { monthly_cap_usd: '50.00',
                                                                                                conversation_cap_usd: '1.50' }.to_json)
    send_as(admin, :put, '/caps', monthly_cap_usd: 50, conversation_cap_usd: 1.5)

    expect(stub).to have_been_requested.once
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq('monthly_cap_usd' => '50.00', 'conversation_cap_usd' => '1.50')
  end

  it 'accepts null to remove the conversation cap' do
    stub = stub_request(:put, "#{internal}/caps").with(body: { monthly_cap_usd: 20, conversation_cap_usd: nil }.to_json)
                                                 .to_return(status: 200, headers: json, body: { monthly_cap_usd: '20.00',
                                                                                                conversation_cap_usd: nil }.to_json)
    send_as(admin, :put, '/caps', monthly_cap_usd: 20, conversation_cap_usd: nil)

    expect(stub).to have_been_requested.once
    expect(response.parsed_body['conversation_cap_usd']).to be_nil
  end

  it 'passes a 400 from the agent service on as a 400' do
    stub_request(:put, "#{internal}/caps").to_return(status: 400, headers: json, body: { error: 'invalid request' }.to_json)
    send_as(admin, :put, '/caps', monthly_cap_usd: 5, conversation_cap_usd: 0)

    expect(response).to have_http_status(:bad_request)
  end

  it 'passes a 422 from the agent service on as a 422' do
    stub_request(:put, "#{internal}/caps").to_return(status: 422, headers: json, body: { error: 'invalid request' }.to_json)
    send_as(admin, :put, '/caps', monthly_cap_usd: 5, conversation_cap_usd: 0)

    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'answers 422 without calling the agent service when a key is missing' do
    stub = stub_request(:put, "#{internal}/caps")
    send_as(admin, :put, '/caps', monthly_cap_usd: 5)
    expect(response).to have_http_status(:unprocessable_entity)

    send_as(admin, :put, '/caps', conversation_cap_usd: 1)
    expect(response).to have_http_status(:unprocessable_entity)
    expect(stub).not_to have_been_requested
  end

  it 'answers 422 without calling the agent service when a value is not a number' do
    stub = stub_request(:put, "#{internal}/caps")
    [{ monthly_cap_usd: '50', conversation_cap_usd: 1 }, { monthly_cap_usd: 5, conversation_cap_usd: '' },
     { monthly_cap_usd: [5], conversation_cap_usd: 1 }, { monthly_cap_usd: 5, conversation_cap_usd: { a: 1 } },
     { monthly_cap_usd: nil, conversation_cap_usd: 1 }].each do |body|
      send_as(admin, :put, '/caps', body)
      expect(response).to have_http_status(:unprocessable_entity)
    end
    expect(stub).not_to have_been_requested
  end

  it 'refuses an agent who is not an administrator' do
    send_as(agent, :get, '/spend')
    expect(response).to have_http_status(:unauthorized)

    send_as(agent, :put, '/caps', monthly_cap_usd: 5)
    expect(response).to have_http_status(:unauthorized)
  end
end
