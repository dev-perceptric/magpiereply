require 'rails_helper'

RSpec.describe 'AI agent report', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:url) { "http://agent-api:8080/internal/accounts/#{account.id}/report" }
  let(:conversation) { create(:conversation, account: account) }

  def open_report(user, params = {})
    with_modified_env(MAGPIE_AGENT_URL: 'http://agent-api:8080', MAGPIE_AGENT_KEY: 'k' * 40) do
      get "/api/v1/accounts/#{account.id}/ai_agent/report", params: params, headers: user.create_new_auth_token
    end
  end

  it "sends the team's ratings from both periods along" do
    [[5, 2.days.ago], [2, 10.days.ago], [4, 20.days.ago]].each do |rating, given_at|
      create(:csat_survey_response, account: account, conversation: conversation, rating: rating, created_at: given_at)
    end
    create(:csat_survey_response, rating: 1)
    stub = stub_request(:post, url).to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: { days: 7 }.to_json)
    open_report(admin, days: 7)
    expect(response.parsed_body).to eq('days' => 7)
    id = conversation.display_id
    expect(stub.with(body: { days: 7, ratings: [{ conversation_id: id, rating: 2, current: false },
                                                { conversation_id: id, rating: 5, current: true }] }.to_json)).to have_been_requested
  end

  it 'uses 30 days for anything else, and is for administrators' do
    stub = stub_request(:post, url).to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: '{}')
    open_report(admin, days: 5000)
    expect(stub.with(body: { days: 30, ratings: [] }.to_json)).to have_been_requested
    open_report(create(:user, account: account, role: :agent))
    expect(response).to have_http_status(:unauthorized)
  end
end
