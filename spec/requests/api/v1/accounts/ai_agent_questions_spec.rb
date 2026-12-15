require 'rails_helper'

RSpec.describe 'AI Agent question sets API', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent_user) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent/questions" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/questions" }
  let(:question) { { id: 1, question: 'Refund time?', expected: 'Five days.', created_at: '2026-12-15T10:00:00Z' } }

  def call(method, path = '', user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  [[:get, ''], [:post, ''], [:delete, '/1'], [:post, '/run']].each do |method, path|
    it "refuses #{method.upcase} #{path} for agents who are not administrators" do
      call(method, path, user: agent_user, params: { question: 'a', expected: 'b' })
      expect(response).to have_http_status(:unauthorized)
    end
  end

  it 'lists the questions' do
    stub_request(:get, internal).to_return(status: 200, headers: json, body: { questions: [question] }.to_json)
    call(:get)
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body['questions'].first['question']).to eq('Refund time?')
  end

  it 'adds a question through the agent' do
    stub = stub_request(:post, internal).with(body: { question: 'Refund time?', expected: 'Five days.' }.to_json)
                                        .to_return(status: 201, body: question.to_json, headers: json)
    call(:post, params: { question: 'Refund time?', expected: 'Five days.', extra: 'x' })
    expect(response).to have_http_status(:created)
    expect(response.parsed_body['id']).to eq(1)
    expect(stub).to have_been_requested
  end

  it 'passes the agent sentence through when the question is refused' do
    stub_request(:post, internal).to_return(status: 422, headers: json, body: { error: 'Write a question and what a good answer says.' }.to_json)
    call(:post, params: { question: '', expected: '' })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('Write a question and what a good answer says.')
  end

  it 'passes the full-set sentence through as a conflict' do
    stub_request(:post, internal).to_return(status: 409, headers: json,
                                            body: { error: 'You can keep 50 questions. Delete one to add another.' }.to_json)
    call(:post, params: { question: 'Q', expected: 'A' })
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('You can keep 50 questions. Delete one to add another.')
  end

  it 'removes a question' do
    stub = stub_request(:delete, "#{internal}/1").to_return(status: 204)
    call(:delete, '/1')
    expect(response).to have_http_status(:no_content)
    expect(stub).to have_been_requested
  end

  it 'says the question is gone, not that a website was removed' do
    stub_request(:delete, "#{internal}/9").to_return(status: 404, headers: json, body: { error: 'not found' }.to_json)
    call(:delete, '/9')
    expect(response).to have_http_status(:not_found)
    expect(response.parsed_body['error']).to eq('That question was already deleted.')
  end

  it 'starts a run' do
    stub = stub_request(:post, "#{internal}/run").to_return(status: 202, headers: json, body: { id: 7 }.to_json)
    call(:post, '/run')
    expect(response).to have_http_status(:accepted)
    expect(response.parsed_body['id']).to eq(7)
    expect(stub).to have_been_requested
  end

  it 'passes through a run that is refused' do
    stub_request(:post, "#{internal}/run").to_return(status: 409, headers: json, body: { error: 'A test is already running.' }.to_json)
    call(:post, '/run')
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body['error']).to eq('A test is already running.')
  end

  it 'passes through a run with no questions' do
    stub_request(:post, "#{internal}/run").to_return(status: 422, headers: json, body: { error: 'Add a question first.' }.to_json)
    call(:post, '/run')
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to eq('Add a question first.')
  end
end
