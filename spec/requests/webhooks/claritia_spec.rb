require 'rails_helper'

RSpec.describe 'Claritia webhook', type: :request do
  let(:secret) { 'whsec_test' }
  let(:account) { create(:account) }
  let!(:invited) { create(:user, account: account, email: 'typo@example.com', custom_attributes: { phone_number: '1' }, skip_confirmation: false) }

  before { create(:installation_config, name: 'CLARITIA_WEBHOOK_SECRET', value: secret) }

  def deliver(type, to:, at: Time.current.to_i, signed_with: secret)
    body = { type: type, data: { to: to } }.to_json
    signature = OpenSSL::HMAC.hexdigest('SHA256', signed_with, "#{at}.#{body}")
    post '/webhooks/claritia', params: body, headers: { 'Claritia-Signature' => "t=#{at},v1=#{signature}", 'Content-Type' => 'application/json' }
  end

  it 'marks an invited person whose email did not arrive, for the Agents page' do
    deliver('email.bounced', to: 'typo@example.com')

    expect(response).to have_http_status(:ok)
    expect(invited.reload.custom_attributes).to eq('phone_number' => '1', 'email_problem' => 'bounced')
  end

  it 'leaves someone who already confirmed alone' do
    member = create(:user, account: account)
    deliver('email.bounced', to: member.email)

    expect(member.reload.custom_attributes).to eq({})
  end

  it 'accepts news about other emails and other people without changing anything' do
    deliver('email.complained', to: 'typo@example.com')
    expect(response).to have_http_status(:ok)
    deliver('email.failed', to: 'nobody@example.com')
    expect(response).to have_http_status(:ok)

    expect(invited.reload.custom_attributes).not_to have_key('email_problem')
  end

  it 'refuses a wrong, old or missing signature' do
    deliver('email.bounced', to: 'typo@example.com', signed_with: 'someone else')
    expect(response).to have_http_status(:unauthorized)
    deliver('email.bounced', to: 'typo@example.com', at: 10.minutes.ago.to_i)
    expect(response).to have_http_status(:unauthorized)
    post '/webhooks/claritia', params: '{}', headers: { 'Content-Type' => 'application/json' }
    expect(response).to have_http_status(:unauthorized)

    expect(invited.reload.custom_attributes).not_to have_key('email_problem')
  end
end
