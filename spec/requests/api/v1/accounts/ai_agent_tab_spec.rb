require 'rails_helper'

RSpec.describe 'AI Agent tab API', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent_user) { create(:user, account: account, role: :agent) }
  let(:inbox) { create(:inbox, account: account) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }

  def call(method, path, user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  describe 'for someone who is not an administrator' do
    [[:post, '/preview'], [:get, '/overview']].each do |method, path|
      it "refuses #{method.upcase} #{path}" do
        call(method, path, user: agent_user)
        expect(response).to have_http_status(:unauthorized)
      end
    end

    it 'refuses a channel mode change' do
      call(:put, "/inboxes/#{inbox.id}", user: agent_user, params: { mode: 'draft' })
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'channel modes' do
    let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
    let(:connected) { true }
    let!(:connect) do
      stub_request(:post, "#{internal}/connect")
        .to_return(status: 200, headers: json,
                   body: { hook_url: 'https://agent.example.com/hooks/chatwoot/h', panel_url: 'https://agent.example.com/panel/p' }.to_json)
    end

    before do
      stub_request(:get, internal)
        .to_return(status: 200, headers: json, body: { connected: connected, mode: 'draft', inbox_ids: [], inboxes: [] }.to_json)
    end

    def stub_mode(mode)
      answer = { inbox_id: inbox.id, mode: mode }
      stub_request(:put, "#{internal}/inboxes/#{inbox.id}")
        .with(body: { mode: mode }.to_json)
        .to_return(status: 200, headers: json, body: answer.to_json)
    end

    it "sets one inbox's mode and attaches Magpie's bot to it" do
      bot
      stub = stub_mode('draft')
      call(:put, "/inboxes/#{inbox.id}", params: { mode: 'draft' })
      expect(stub).to have_been_requested
      expect(response.parsed_body).to eq('inbox_id' => inbox.id, 'mode' => 'draft')
      expect(inbox.reload.agent_bot).to eq(bot)
      expect(connect).not_to have_been_requested
    end

    it 'takes the bot off the inbox when it is set to off' do
      create(:agent_bot_inbox, inbox: inbox, agent_bot: bot)
      stub_mode('off')
      call(:put, "/inboxes/#{inbox.id}", params: { mode: 'off' })
      expect(inbox.reload.agent_bot).to be_nil
    end

    context 'when Magpie was never turned on' do
      let(:connected) { false }

      it 'connects the account first' do
        stub_mode('draft')
        call(:put, "/inboxes/#{inbox.id}", params: { mode: 'draft' })
        expect(connect).to have_been_requested
        expect(inbox.reload.agent_bot.name).to eq('Magpie AI')
      end
    end

    it 'sends only the audience when only the audience changes' do
      answer = { inbox_id: inbox.id, audience: 'signed_in' }
      stub = stub_request(:put, "#{internal}/inboxes/#{inbox.id}").with(body: { audience: 'signed_in' }.to_json)
                                                                  .to_return(status: 200, body: answer.to_json, headers: json)
      call(:put, "/inboxes/#{inbox.id}", params: { audience: 'signed_in' })
      expect(stub).to have_been_requested
      expect(connect).not_to have_been_requested
      expect(inbox.reload.agent_bot).to be_nil
    end

    it 'sends the audience along with a mode' do
      bot
      stub = stub_request(:put, "#{internal}/inboxes/#{inbox.id}").with(body: { mode: 'draft', audience: 'visitors' }.to_json)
                                                                  .to_return(status: 200, body: { inbox_id: inbox.id }.to_json, headers: json)
      call(:put, "/inboxes/#{inbox.id}", params: { mode: 'draft', audience: 'visitors' })
      expect(stub).to have_been_requested
      expect(inbox.reload.agent_bot).to eq(bot)
    end

    it 'passes the reply settings on, an empty closing message included' do
      changes = { max_replies: 4, quiet_action: 'review', quiet_minutes: 30, quiet_message: '' }
      stub = stub_request(:put, "#{internal}/inboxes/#{inbox.id}").with(body: changes.to_json)
                                                                  .to_return(status: 200, body: { inbox_id: inbox.id }.to_json, headers: json)
      call(:put, "/inboxes/#{inbox.id}", params: changes)
      expect(stub).to have_been_requested
      expect(connect).not_to have_been_requested
    end

    it 'keeps what the app needs on the bot link' do
      answer = { inbox_id: inbox.id, mode: 'auto', hours: 'after_hours', hold_templates: true, ai_label: false, max_replies: 3 }
      bot
      stub_request(:put, "#{internal}/inboxes/#{inbox.id}").to_return(status: 200, body: answer.to_json, headers: json)
      call(:put, "/inboxes/#{inbox.id}", params: { mode: 'auto' })
      expect(inbox.reload.agent_bot_inbox.settings)
        .to eq('mode' => 'auto', 'hours' => 'after_hours', 'hold_templates' => true, 'ai_label' => false)
    end

    it 'answers 422 when nothing to change is sent' do
      call(:put, "/inboxes/#{inbox.id}", params: {})
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body['error']).to eq('Pick what to change.')
    end

    it "answers 404 for another account's inbox" do
      other = create(:inbox)
      call(:put, "/inboxes/#{other.id}", params: { mode: 'draft' })
      expect(response).to have_http_status(:not_found)
    end

    it "shows the gate's reason when Auto isn't unlocked" do
      stub_request(:put, "#{internal}/inboxes/#{inbox.id}")
        .to_return(status: 422, headers: json, body: { error: 'Auto unlocks after a replay test of at least 10 replies your team sent.' }.to_json)
      call(:put, "/inboxes/#{inbox.id}", params: { mode: 'auto' })
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body['error']).to start_with('Auto unlocks')
    end
  end

  describe 'preview' do
    let(:preview) do
      { messages: [{ role: 'customer', content: 'I was charged twice' }], customer: { email: 'maya@example.com', verified: true }, use_draft: true }
    end

    it 'passes the conversation through and returns the reply' do
      answer = { reply: 'Hi', steps: [{ label: 'Looked up recent charges' }], sources: [], handoff: false }
      stub = stub_request(:post, "#{internal}/preview").with(body: preview.merge(contact_id: nil, channel: 'chat').to_json)
                                                       .to_return(status: 200, headers: json, body: answer.to_json)
      call(:post, '/preview', params: preview)
      expect(stub).to have_been_requested
      expect(response.parsed_body).to eq(answer.deep_stringify_keys)
    end

    it 'sends the contact when it belongs to the account' do
      contact = create(:contact, account: account)
      stub = stub_request(:post, "#{internal}/preview").with(body: preview.merge(contact_id: contact.id, channel: 'chat').to_json)
                                                       .to_return(status: 200, headers: json, body: { reply: 'Hi' }.to_json)
      call(:post, '/preview', params: preview.merge(contact_id: contact.id))
      expect(stub).to have_been_requested
    end

    it 'passes the email channel through' do
      stub = stub_request(:post, "#{internal}/preview").with(body: preview.merge(contact_id: nil, channel: 'email').to_json)
                                                       .to_return(status: 200, headers: json, body: { reply: 'Hi' }.to_json)
      call(:post, '/preview', params: preview.merge(channel: 'email'))
      expect(stub).to have_been_requested
    end

    it 'refuses a channel other than chat or email' do
      call(:post, '/preview', params: preview.merge(channel: 'sms'))
      expect(response).to have_http_status(:unprocessable_entity)
    end

    it 'refuses a contact from another account in a preview' do
      call(:post, '/preview', params: preview.merge(contact_id: create(:contact).id))
      expect(response).to have_http_status(:not_found)
    end

    it 'answers 429 over the hourly limit' do
      stub_request(:post, "#{internal}/preview")
        .to_return(status: 429, headers: json, body: { error: 'You can try 60 messages an hour. Try again in a few minutes.' }.to_json)
      call(:post, '/preview', params: preview)
      expect(response).to have_http_status(:too_many_requests)
      expect(response.parsed_body['error']).to eq('You can try 60 messages an hour. Try again in a few minutes.')
    end
  end

  it 'passes the overview through' do
    body = { last_30_days: { conversations: 3, solved_by_magpie: 2, handed_off: 1 }, needs: [] }
    stub_request(:get, "#{internal}/overview").to_return(status: 200, headers: json, body: body.to_json)
    call(:get, '/overview')
    expect(response.parsed_body).to eq(body.deep_stringify_keys)
  end
end
