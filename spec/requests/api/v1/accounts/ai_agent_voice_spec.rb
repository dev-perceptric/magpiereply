require 'rails_helper'

RSpec.describe 'AI agent: voice', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}" }

  def as(user, method, path, params = nil)
    with_modified_env(**env) do
      public_send(method, path, params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  def answer(body, status: 200)
    { status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json }
  end

  it 'shows the voice agents to administrators only' do
    stub_request(:get, "#{internal}/voice").to_return(answer({ status: 'ready', agents: [{ id: 3 }], numbers: [] }))

    as(admin, :get, "#{base}/voice")
    expect(response.parsed_body['agents'].pluck('id')).to eq([3])
    as(agent, :get, "#{base}/voice")
    expect(response).to have_http_status(:unauthorized)
  end

  it "makes the account's bot before its first voice agent" do
    stub_request(:post, "#{internal}/connect")
      .to_return(answer({ hook_url: 'https://agent.example.com/hooks/x', panel_url: 'https://agent.example.com/panel' }))
    created = stub_request(:post, "#{internal}/voice/agents").with(body: { name: 'Riley', job: 'support' })
                                                             .to_return(answer({ agent: { id: 3 } }, status: 201))

    as(admin, :post, "#{base}/voice/agents", { name: 'Riley', job: 'support', team_id: 9 })
    expect(response).to have_http_status(:created)
    expect(created).to have_been_requested
    expect(account.agent_bots.pluck(:name)).to eq(['Magpie AI'])
  end

  it 'saves and publishes an agent, and passes on why Cartesia refused' do
    saved = stub_request(:put, "#{internal}/voice/agents/3").with(body: { draft: { name: 'Riley' }, updated_at: 'now' }).to_return(answer({}))
    stub_request(:post, "#{internal}/voice/agents/3/publish").to_return(answer({ error: 'Voice not found.' }, status: 502))

    as(admin, :put, "#{base}/voice/agents/3", { draft: { name: 'Riley' }, updated_at: 'now' })
    expect(saved).to have_been_requested
    as(admin, :post, "#{base}/voice/agents/3/publish")
    expect(response).to have_http_status(:bad_gateway)
    expect(response.parsed_body['error']).to eq('Voice not found.')
  end

  it 'starts and ends a test call' do
    stub_request(:post, "#{internal}/voice/agents/3/tests").to_return(answer({ token: 'once' }, status: 201))
    ended = stub_request(:post, "#{internal}/voice/agents/3/tests/ac_1/end").with(body: { seconds: 61.0 })
                                                                            .to_return(answer({ test_minutes_left: 19 }))

    as(admin, :post, "#{base}/voice/agents/3/tests")
    expect(response.parsed_body['token']).to eq('once')
    as(admin, :post, "#{base}/voice/agents/3/tests/ac_1/end", { seconds: 61 })
    expect(ended).to have_been_requested
  end

  it 'adds a new number or one from Twilio, and assigns it' do
    fresh = stub_request(:post, "#{internal}/voice/numbers").with(body: { label: 'Main' }).to_return(answer({}, status: 201))
    twilio = stub_request(:post, "#{internal}/voice/numbers/twilio").to_return(answer({}, status: 201))
    assigned = stub_request(:put, "#{internal}/voice/numbers/5").with(body: { agent_id: 3 }).to_return(answer({}))
    stopped = stub_request(:put, "#{internal}/voice/numbers/5").with(body: { agent_id: nil }).to_return(answer({}))

    as(admin, :post, "#{base}/voice/numbers", { label: 'Main' })
    as(admin, :post, "#{base}/voice/numbers", { label: 'Main', number: '+14155550100', account_sid: 'AC1' })
    as(admin, :put, "#{base}/voice/numbers/5", { agent_id: 3 })
    as(admin, :put, "#{base}/voice/numbers/5", { agent_id: nil })
    expect([fresh, twilio, assigned, stopped]).to all(have_been_requested.once)
  end

  it 'teaches a phone agent an answer' do
    taught = stub_request(:post, "#{internal}/voice/teach").with(body: { title: 'Canada', body: 'Yes.', gap_id: 4, voice_agent_ids: [3] })
                                                           .to_return(status: 204)

    as(admin, :post, "#{base}/voice/teach", { title: 'Canada', body: 'Yes.', gap_id: 4, voice_agent_ids: [3] })
    expect(response).to have_http_status(:no_content)
    expect(taught).to have_been_requested
  end

  describe 'POST /ai_agent/voice_calls' do
    let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
    let(:call) do
      { call_id: 12, agent_name: 'Riley', caller: '+14155550123', seconds: 30, needs_reply: false, transcript: [{ who: 'caller', text: 'Hi' }] }
    end

    it "puts the call in the inbox for the account's Magpie bot, and nobody else" do
      post "#{base}/voice_calls", params: call, headers: { api_access_token: bot.access_token.token }, as: :json
      expect(response.parsed_body['conversation_id']).to eq(account.conversations.last.display_id)

      post "#{base}/voice_calls", params: call, headers: admin.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)
    end

    it 'saves a call after the trial ended, so no message is lost' do
      with_modified_env(BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie') do
        account.billing.update!(trial_ends_at: 1.day.ago)
        post "#{base}/voice_calls", params: call, headers: { api_access_token: bot.access_token.token }, as: :json
      end

      expect(response).to have_http_status(:success)
      expect(account.conversations.count).to eq(1)
    end
  end
end
