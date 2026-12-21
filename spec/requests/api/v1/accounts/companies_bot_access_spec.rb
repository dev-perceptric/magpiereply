require 'rails_helper'

RSpec.describe 'Agent bot access to companies', type: :request do
  let(:account) { create(:account) }
  let(:bot) { create(:agent_bot, account: account) }
  let(:company) { create(:company, account: account, name: 'Acme GmbH') }

  before { account.enable_features!('companies') }

  it 'lets an agent bot read a company' do
    get "/api/v1/accounts/#{account.id}/companies/#{company.id}", headers: { api_access_token: bot.access_token.token }

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig('payload', 'name')).to eq('Acme GmbH')
  end

  it 'does not let an agent bot change a company' do
    patch "/api/v1/accounts/#{account.id}/companies/#{company.id}", params: { name: 'Changed' },
                                                                    headers: { api_access_token: bot.access_token.token }

    expect(response).to have_http_status(:unauthorized)
    expect(company.reload.name).to eq('Acme GmbH')
  end
end
