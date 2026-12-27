require 'rails_helper'

RSpec.describe Magpie::Billing::SyncAgentPlanJob do
  let(:env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie', MAGPIE_AGENT_URL: 'https://agent.example.com', MAGPIE_AGENT_KEY: 'k' * 32 } }
  let(:account) { with_modified_env(**env) { create(:account) } }

  def stub_plan(status: 200, body: {})
    stub_request(:put, "https://agent.example.com/internal/accounts/#{account.id}/plan")
      .to_return(status: status, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it "sends what the account's plan includes" do
    account.billing.update!(stripe_subscription_id: 'sub_1', subscription_status: 'active', plan: 'growth', interval: 'month')
    request = stub_plan

    with_modified_env(**env) { described_class.perform_now(account) }

    expect(request.with(body: { ai_budget_usd: 120, staff_uses: 1000 })).to have_been_requested
  end

  it 'sends no limits for a free account, or when billing is off' do
    request = stub_plan
    with_modified_env(**env, BILLING_STRIPE_SECRET_KEY: '') { described_class.perform_now(account) }
    account.billing.update!(exempt: true)
    with_modified_env(**env) { described_class.perform_now(account) }

    expect(request.with(body: { ai_budget_usd: nil, staff_uses: nil })).to have_been_requested.twice
  end

  it 'gives up quietly for a team that has not turned Magpie on' do
    stub_plan(status: 409, body: { error: 'not connected' })

    expect { with_modified_env(**env) { described_class.perform_now(account) } }.not_to have_enqueued_job(described_class)
  end
end
