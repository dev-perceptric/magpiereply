require 'rails_helper'

RSpec.describe 'Reply box AI buttons', type: :request do
  let(:agent_url) { 'http://agent-api:8080' }
  let(:account) { create(:account, locale: 'fr') }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:conversation) { create(:conversation, account: account) }
  let(:params) { { conversation_display_id: conversation.display_id, content: 'Draft', operation: 'improve' } }
  let(:write_url) { "#{agent_url}/internal/accounts/#{account.id}/staff/write" }
  let!(:written) do
    stub_request(:post, write_url).to_return(status: 200, body: { text: 'Better' }.to_json, headers: { 'Content-Type' => 'application/json' })
  end

  before do
    account.enable_features!('captain_tasks')
    create(:agent_bot, account: account, name: 'Magpie AI')
    stub_request(:get, "#{agent_url}/internal/accounts/#{account.id}")
      .to_return(status: 200, body: { connected: true }.to_json, headers: { 'Content-Type' => 'application/json' })
  end

  def press(action, body = params, user: agent)
    with_modified_env(MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40) do
      post "/api/v1/accounts/#{account.id}/captain/tasks/#{action}", params: body, headers: user.create_new_auth_token, as: :json
    end
  end

  %w[summarize reply_suggestion rewrite follow_up].each do |action|
    it "#{action} needs access to the chat" do
      press(action)
      expect(response).to have_http_status(:unauthorized)

      other = create(:conversation)
      other.update!(display_id: conversation.display_id + 1)
      press(action, params.merge(conversation_display_id: other.display_id))
      expect(response).to have_http_status(:not_found)
      expect(written).not_to have_been_requested
    end
  end

  context 'with access to the chat' do
    before do
      create(:inbox_member, inbox: conversation.inbox, user: agent)
      create(:message, conversation: conversation, account: account, content: 'Do you ship to Canada?')
      create(:message, conversation: conversation, account: account, content: 'Ask Sam first', private: true, message_type: :outgoing)
    end

    it 'sends the chat without private notes when it suggests a reply' do
      press('reply_suggestion')

      expect(response.parsed_body).to eq(
        'message' => 'Better', 'follow_up_context' => { 'event_name' => 'reply_suggestion', 'last_response' => 'Better' }
      )
      expect(WebMock).to(have_requested(:post, write_url).with do |request|
        body = JSON.parse(request.body)
        body['history'] == [{ 'role' => 'customer', 'content' => 'Do you ship to Canada?' }] && body['language'] == 'French'
      end)
    end

    it 'sends only the draft for a rewrite' do
      press('rewrite')
      expect(WebMock).to(have_requested(:post, write_url).with { |request| JSON.parse(request.body).values_at('text', 'history') == ['Draft', []] })
    end

    it 'changes the last result' do
      press('follow_up', params.merge(message: 'Shorter', follow_up_context: { event_name: 'summarize', last_response: 'Long text' }))
      expect(WebMock).to(have_requested(:post, write_url).with do |request|
        JSON.parse(request.body).values_at('operation', 'change') == ['summarize', { 'result' => 'Long text', 'request' => 'Shorter' }]
      end)
    end

    it 'refuses an operation it does not know' do
      press('rewrite', params.merge(operation: 'swear'))
      expect(response).to have_http_status(:unprocessable_entity)
      expect(written).not_to have_been_requested
    end

    it "passes on the agent's reason when the month is used up" do
      stub_request(:post, write_url).to_return(status: 429, body: { error: 'Used up.' }.to_json, headers: { 'Content-Type' => 'application/json' })
      press('summarize')
      expect(response).to have_http_status(:too_many_requests)
      expect(response.parsed_body['error']).to eq('Used up.')
    end
  end

  it 'rewrites without a chat, for a new message' do
    press('rewrite', { content: 'Draft', operation: 'professional' })
    expect(response).to have_http_status(:ok)
  end

  it 'answers with a reason when AI is not set up, or is turned off for the account' do
    post "/api/v1/accounts/#{account.id}/captain/tasks/rewrite", params: params, headers: agent.create_new_auth_token, as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    account.disable_features!('captain_tasks')
    press('rewrite', { content: 'Draft', operation: 'professional' })
    expect(response).to have_http_status(:unprocessable_entity)
    expect(written).not_to have_been_requested
  end
end
