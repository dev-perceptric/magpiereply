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

    plan = { ai_budget_usd: 120, staff_uses: 1000, voice: true, calls_limited_from: nil, calls_limited_until: nil }
    expect(request.with(body: plan)).to have_been_requested
  end

  it 'says when calls are limited on a trial' do
    request = stub_plan
    with_modified_env(**env) { described_class.perform_now(account) }

    limited_from = account.billing.trial_ends_at.iso8601
    expect(request.with(body: hash_including(calls_limited_from: limited_from, calls_limited_until: nil))).to have_been_requested
  end

  it 'sends no limits for a free account, or when billing is off' do
    request = stub_plan
    with_modified_env(**env, BILLING_STRIPE_SECRET_KEY: '') { described_class.perform_now(account) }
    account.billing.update!(exempt: true)
    with_modified_env(**env) { described_class.perform_now(account) }

    no_limits = { ai_budget_usd: nil, staff_uses: nil, calls_limited_from: nil, calls_limited_until: nil }
    expect(request.with(body: { **no_limits, voice: false })).to have_been_requested.once
    expect(request.with(body: { **no_limits, voice: true })).to have_been_requested.once
  end

  it 'gives up quietly for a team that has not turned Magpie on' do
    stub_plan(status: 409, body: { error: 'not connected' })

    expect { with_modified_env(**env) { described_class.perform_now(account) } }.not_to have_enqueued_job(described_class)
  end
end
