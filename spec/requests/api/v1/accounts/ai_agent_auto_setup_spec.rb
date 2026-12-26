require 'rails_helper'

RSpec.describe 'AI Agent setup', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account, display_name: 'Priya Shah', email: 'priya@example.com') }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:internal) { "http://agent-api:8080/internal/accounts/#{account.id}/auto_setup" }
  let(:shown) { { 'setup' => { 'status' => 'working', 'stage' => 'reading' }, 'answers' => nil, 'agent' => { 'name' => 'Magpie' } } }

  def call(method, body = nil, user: admin)
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) do
      public_send(method, "/api/v1/accounts/#{account.id}/ai_agent/auto_setup", params: body, headers: user.create_new_auth_token, as: :json)
    end
  end

  def agent_answers(method, status: 200, body: shown)
    stub_request(method, internal).to_return(status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it 'shows how far it is to administrators only' do
    agent_answers(:get)
    call(:get)
    expect(response.parsed_body).to eq(shown)

    call(:get, user: agent)
    expect(response).to have_http_status(:unauthorized)
  end

  it 'sends conversations only when asked' do
    past = [{ id: 5, messages: [{ role: 'customer', content: 'Hello' }] }]
    reader = instance_double(Magpie::PastConversations, recent: past)
    allow(Magpie::PastConversations).to receive(:new).with(account).and_return(reader)

    without = agent_answers(:post, status: 202).with(body: { conversations: [], by: 'Priya Shah' })
    call(:post, { include_conversations: false })
    expect(without).to have_been_requested.once
    expect(reader).not_to have_received(:recent)

    with = agent_answers(:post, status: 202).with(body: { conversations: past, by: 'Priya Shah' })
    call(:post, { include_conversations: true })
    expect(with).to have_been_requested.once
    expect(reader).to have_received(:recent).with(limit: 150)
    expect(response).to have_http_status(:accepted)
  end

  it 'refuses an unclear choice, and passes a refusal on with its sentence' do
    call(:post, {})
    expect(response).to have_http_status(:unprocessable_entity)
    expect(a_request(:any, /agent-api/)).not_to have_been_made

    agent_answers(:post, status: 409, body: { error: 'Magpie is still setting up.' })
    call(:post, { include_conversations: false })
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('Magpie is still setting up.')
  end
end
