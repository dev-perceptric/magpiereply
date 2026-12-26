require 'rails_helper'

RSpec.describe 'AI agent: refund approvals', type: :request do
  let(:account) { create(:account) }
  let(:inbox) { create(:inbox, account: account) }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:admin) { create(:user, :administrator, account: account, name: 'Dana') }
  let(:member) { create(:user, account: account, role: :agent) }
  let(:outsider) { create(:user, account: account, role: :agent) }
  let(:team) { create(:team, account: account) }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:base) { "/api/v1/accounts/#{account.id}/ai_agent/actions" }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/actions" }
  let(:card) { { id: 7, status: 'awaiting_approval', amount: '$34.00', can_decide: true } }

  before do
    create(:inbox_member, inbox: inbox, user: member)
    create(:team_member, team: team, user: member)
    # A team in another account never counts.
    other = create(:account)
    create(:account_user, account: other, user: member)
    create(:team_member, team: create(:team, account: other), user: member)
  end

  def as(user, method, path, params = nil)
    with_modified_env(**env) do
      public_send(method, path, params: params, headers: user.create_new_auth_token, as: :json)
    end
  end

  def answer(body, status: 200)
    { status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json }
  end

  it "lists a conversation's refunds for anyone who can open it, with who is asking" do
    actor = { id: member.id, name: member.name, admin: false, team_ids: [team.id] }
    listed = stub_request(:post, "#{internal}/list")
             .with(body: { conversation_id: conversation.display_id, actor: actor }).to_return(answer({ actions: [card] }))

    as(member, :get, "#{base}?conversation_id=#{conversation.display_id}")

    expect(response.parsed_body['actions'].pluck('id')).to eq([7])
    expect(listed).to have_been_requested.once
  end

  it 'sends a decision with the person from the session, whatever the request says' do
    approved = stub_request(:post, "#{internal}/7/approve").with(
      body: { conversation_id: conversation.display_id, fingerprint: 'abc', customer_message: 'On its way.',
              actor: { id: admin.id, name: 'Dana', admin: true, team_ids: [] } }
    ).to_return(answer({ action: card.merge(status: 'by_hand') }))

    as(admin, :post, "#{base}/7/approve",
       { conversation_id: conversation.display_id, fingerprint: 'abc', customer_message: 'On its way.', actor: { id: 1, admin: true } })

    expect(response.parsed_body['action']['status']).to eq('by_hand')
    expect(approved).to have_been_requested.once
  end

  it "keeps out people who can't open the conversation, other accounts and signed-out visitors" do
    as(outsider, :post, "#{base}/7/approve", { conversation_id: conversation.display_id, fingerprint: 'abc' })
    expect(response).to have_http_status(:unauthorized)

    as(create(:user, :administrator, account: create(:account)), :get, "#{base}?conversation_id=#{conversation.display_id}")
    expect(response).to have_http_status(:unauthorized)

    get "#{base}?conversation_id=#{conversation.display_id}", as: :json
    expect(response).to have_http_status(:unauthorized)

    other = create(:conversation, account: create(:account))
    as(admin, :get, "#{base}?conversation_id=#{other.display_id + 1000}")
    expect(response).to have_http_status(:not_found)
    expect(a_request(:any, /agent-api/)).not_to have_been_made
  end

  it "passes on the agent's own sentence when it refuses" do
    { 403 => :forbidden, 409 => :conflict, 503 => :service_unavailable }.each do |code, status|
      stub_request(:post, "#{internal}/7/approve").to_return(answer({ error: 'Dana already approved this.' }, status: code))
      as(member, :post, "#{base}/7/approve", { conversation_id: conversation.display_id, fingerprint: 'abc' })
      expect(response).to have_http_status(status)
      expect(response.parsed_body['error']).to eq('Dana already approved this.')
    end
  end

  it 'has no other decisions, and none for the Magpie bot' do
    as(admin, :post, "#{base}/7/refund", { conversation_id: conversation.display_id })
    expect(response).to have_http_status(:not_found)

    bot = create(:agent_bot, account: account)
    with_modified_env(**env) do
      post "#{base}/7/approve", params: { conversation_id: conversation.display_id }, headers: { api_access_token: bot.access_token.token }, as: :json
    end
    expect(response).to have_http_status(:unauthorized)
  end
end
