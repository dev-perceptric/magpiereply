require 'rails_helper'

RSpec.describe 'AI Agent answers', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/answers" }
  let(:answers) { { 'run' => nil, 'answers' => [{ 'id' => 3, 'question' => 'Ship to Canada?' }] } }

  def call(method, path = '', body = nil, user: admin)
    with_modified_env(**env) do
      public_send(method, "/api/v1/accounts/#{account.id}/ai_agent/answers#{path}", params: body, headers: user.create_new_auth_token, as: :json)
    end
  end

  def agent_answers(method, path = '', status: 200, body: answers)
    stub_request(method, "#{internal}#{path}").to_return(status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it 'passes the answers through to administrators only' do
    agent_answers(:get)
    call(:get)
    expect(response.parsed_body).to eq(answers)

    call(:get, user: agent)
    expect(response).to have_http_status(:unauthorized)
  end

  it 'sends conversations to a search only when asked' do
    past = [{ id: 5, messages: [{ role: 'customer', content: 'Hello' }] }]
    reader = instance_double(Magpie::PastConversations, recent: past)
    allow(Magpie::PastConversations).to receive(:new).with(account).and_return(reader)

    without = agent_answers(:post, '/runs', status: 202).with(body: { conversations: [] })
    call(:post, '/search', { include_conversations: false })
    expect(without).to have_been_requested.once
    expect(response).to have_http_status(:accepted)

    with = agent_answers(:post, '/runs', status: 202).with(body: { conversations: past })
    call(:post, '/search', { include_conversations: true })
    expect(with).to have_been_requested.once
    expect(reader).to have_received(:recent).with(limit: 150)
  end

  it 'refuses an unclear choice and an answer that is not text' do
    call(:post, '/search', {})
    expect(response).to have_http_status(:unprocessable_entity)
    call(:post, '/3/answer', { answer: ['Yes'] })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end

  it 'saves an answer and skips a question' do
    saved = agent_answers(:post, '/3/answer').with(body: { answer: 'Yes.', test: true })
    call(:post, '/3/answer', { answer: 'Yes.', test: true })
    expect(saved).to have_been_requested.once
    expect(response.parsed_body).to eq(answers)

    skipped = agent_answers(:post, '/3/skip')
    call(:post, '/3/skip')
    expect(skipped).to have_been_requested.once
  end

  it "passes on the agent's own sentence" do
    agent_answers(:post, '/9/answer', status: 404, body: { error: "That question isn't there anymore." })
    call(:post, '/9/answer', { answer: 'Yes.' })
    expect(response).to have_http_status(:not_found)
    expect(response.parsed_body['error']).to eq("That question isn't there anymore.")
  end
end
