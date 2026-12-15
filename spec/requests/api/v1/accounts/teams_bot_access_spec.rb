require 'rails_helper'

RSpec.describe 'Agent bot access to teams', type: :request do
  let(:account) { create(:account) }
  let(:bot) { create(:agent_bot, account: account) }

  it 'lets an agent bot list teams' do
    create(:team, account: account, name: 'Billing')
    get "/api/v1/accounts/#{account.id}/teams", headers: { api_access_token: bot.access_token.token }
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.pluck('name')).to eq([account.teams.last.name])
  end
end
