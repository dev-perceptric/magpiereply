require 'rails_helper'

RSpec.describe Magpie::Billing::SubscriptionSync do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:period_start) { Time.zone.parse('2026-12-01 10:00:00') }
  let(:period_end) { Time.zone.parse('2027-12-01 10:00:00') }

  def stub_subscription(status:, metadata: { account_id: account.id.to_s }, cancel_at_period_end: false)
    items = [
      { id: 'si_plan', object: 'subscription_item', quantity: 1, current_period_start: period_start.to_i, current_period_end: period_end.to_i,
        price: { id: 'price_a', object: 'price', lookup_key: 'magpiereply_growth_yearly' } }
    ]
    body = { id: 'sub_1', object: 'subscription', customer: 'cus_1', status: status, cancel_at_period_end: cancel_at_period_end,
             metadata: metadata, items: { object: 'list', data: items } }
    stub_request(:get, 'https://api.stripe.com/v1/subscriptions/sub_1')
      .to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it 'copies the plan and period from Stripe' do
    stub_subscription(status: 'active', cancel_at_period_end: true)

    billing = with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(billing).to have_attributes(
      plan: 'growth', interval: 'year', subscription_status: 'active', stripe_customer_id: 'cus_1',
      stripe_subscription_id: 'sub_1', current_period_start: period_start, current_period_end: period_end, cancel_at_period_end: true
    )
  end

  it "opens the plan while Stripe waits for the first payment, and keeps the trial's use" do
    stub_subscription(status: 'trialing')

    billing = with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(billing).to have_attributes(state: 'subscribed', plan: 'growth', credit_limit: 1000, usage_period_start: billing.created_at)
  end

  it 'finds the account by Stripe customer when the subscription has no account id' do
    account.billing.update!(stripe_customer_id: 'cus_1')
    stub_subscription(status: 'canceled', metadata: {})

    with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(account.billing.reload.subscription_status).to eq('canceled')
    expect(with_modified_env(**billing_env) { account.reload.billing_locked? }).to be(false)
  end

  it 'locks an account whose subscription was canceled after the trial' do
    account.billing.update!(trial_ends_at: 1.day.ago)
    stub_subscription(status: 'canceled')

    with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(with_modified_env(**billing_env) { account.reload.billing_locked? }).to be(true)
  end

  it 'keeps the open subscription when a spare one is canceled' do
    account.billing.update!(stripe_subscription_id: 'sub_2', subscription_status: 'active', plan: 'starter', interval: 'month')
    stub_subscription(status: 'canceled')

    with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(account.billing.reload).to have_attributes(stripe_subscription_id: 'sub_2', subscription_status: 'active', plan: 'starter')
  end

  it 'takes over a new subscription once the old one ended' do
    account.billing.update!(stripe_subscription_id: 'sub_2', subscription_status: 'canceled', plan: 'starter', interval: 'month')
    stub_subscription(status: 'active')

    with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(account.billing.reload).to have_attributes(stripe_subscription_id: 'sub_1', subscription_status: 'active', plan: 'growth')
  end
end
