require 'rails_helper'

RSpec.describe 'Suggested labels and priority', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:headers) { create(:user, :administrator, account: account).create_new_auth_token }
  let(:base) { "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/suggestions" }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/chats/sort" }

  around { |example| with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) { example.run } }

  before do
    account.enable_features!('captain_tasks')
    create(:label, account: account, title: 'billing')
    create(:message, account: account, inbox: conversation.inbox, conversation: conversation, message_type: :incoming, content: 'Charged twice')
    create(:custom_attribute_definition, account: account, attribute_model: 'contact_attribute', attribute_key: 'plan',
                                         attribute_display_name: 'Plan')
    conversation.contact.update!(custom_attributes: { 'plan' => 'Pro' })
    stub_request(:post, url).to_return(status: 200, headers: { 'Content-Type' => 'application/json' },
                                       body: { chats: [{ id: conversation.id, labels: ['billing'], priority: 'high', yes: [] }] }.to_json)
  end

  it 'reads the chat with what the team saved about the customer' do
    get "#{base}/labels", headers: headers
    expect(response.parsed_body).to eq('labels' => [{ 'title' => 'billing' }])
    expect(a_request(:post, url).with(body: hash_including('chats' => [{ 'id' => conversation.id, 'about' => 'Plan: Pro',
                                                                         'history' => [{ 'role' => 'customer', 'content' => 'Charged twice' }] }])))
      .to have_been_made
    get "#{base}/priority", headers: headers
    expect(response.parsed_body).to eq('priority' => 'high')
    expect(conversation.reload.priority).to be_nil
  end

  it 'needs Magpie to be turned on' do
    account.disable_features!('captain_tasks')
    get "#{base}/labels", headers: headers
    expect(response).to have_http_status(:unprocessable_entity)
  end
end
