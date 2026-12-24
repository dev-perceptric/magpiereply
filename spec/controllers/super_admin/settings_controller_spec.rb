require 'rails_helper'

RSpec.describe 'Super Admin settings', type: :request do
  let(:super_admin) { create(:super_admin) }

  before { sign_in(super_admin, scope: :super_admin) }

  it 'shows the settings without links to the upstream billing pages' do
    get '/super_admin/settings'

    expect(response).to have_http_status(:success)
    expect(response.body).not_to match(/chatwoot\.com/i)
    expect(response.body).not_to include('Enterprise')
  end
end
