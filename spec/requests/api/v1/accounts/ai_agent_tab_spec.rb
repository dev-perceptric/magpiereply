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
  let(:behavior) { { name: 'Pip', tone: 'warm', instructions: 'Say we.', handoff_rules: ['a lawyer is mentioned'], updated_at: nil } }

  def call(method, path, user: admin, params: nil)
    with_modified_env(**env) do
      public_send(method, "#{base}#{path}", params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  describe 'for someone who is not an administrator' do
    [[:get, '/behavior'], [:put, '/behavior'], [:post, '/behavior/publish'], [:post, '/preview'], [:get, '/overview']].each do |method, path|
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

  describe 'behavior' do
    it 'passes the draft and live copies through' do
      body = { draft: behavior, live: behavior, unpublished: false }
      stub_request(:get, "#{internal}/behavior").to_return(status: 200, headers: json, body: body.to_json)
      call(:get, '/behavior')
      expect(response.parsed_body).to eq(body.deep_stringify_keys)
    end

    it 'saves the draft with only the known fields' do
      stub = stub_request(:put, "#{internal}/behavior").with(body: behavior.to_json)
                                                       .to_return(status: 200, headers: json, body: { unpublished: true }.to_json)
      call(:put, '/behavior', params: behavior.merge(extra: 'dropped'))
      expect(stub).to have_been_requested
      expect(response).to have_http_status(:ok)
    end

    it "shows the agent's 422 reason" do
      stub_request(:put, "#{internal}/behavior")
        .to_return(status: 422, headers: json, body: { error: 'Instructions can be at most 4,000 characters.' }.to_json)
      call(:put, '/behavior', params: behavior)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body['error']).to eq('Instructions can be at most 4,000 characters.')
    end

    it 'answers 409 when someone else saved first' do
      stub_request(:put, "#{internal}/behavior")
        .to_return(status: 409, headers: json, body: { error: 'Someone else changed this. Reload to see their changes.' }.to_json)
      call(:put, '/behavior', params: behavior)
      expect(response).to have_http_status(:conflict)
      expect(response.parsed_body['error']).to eq('Someone else changed this. Reload to see their changes.')
    end

    it 'publishes' do
      stub = stub_request(:post, "#{internal}/behavior/publish").to_return(status: 200, headers: json, body: { unpublished: false }.to_json)
      call(:post, '/behavior/publish')
      expect(stub).to have_been_requested
      expect(response.parsed_body).to eq('unpublished' => false)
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
      stub = stub_request(:post, "#{internal}/preview").with(body: preview.to_json)
                                                       .to_return(status: 200, headers: json, body: answer.to_json)
      call(:post, '/preview', params: preview)
      expect(stub).to have_been_requested
      expect(response.parsed_body).to eq(answer.deep_stringify_keys)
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
