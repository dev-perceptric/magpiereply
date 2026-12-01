require 'rails_helper'

RSpec.describe Magpie::Billing::SubscriptionSync do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:period_start) { Time.zone.parse('2026-12-01 10:00:00') }
  let(:period_end) { Time.zone.parse('2027-12-01 10:00:00') }

  def stub_subscription(status:, metadata: { account_id: account.id.to_s }, cancel_at_period_end: false)
    items = [
      { id: 'si_plan', object: 'subscription_item', quantity: 1, current_period_start: period_start.to_i, current_period_end: period_end.to_i,
        price: { id: 'price_a', object: 'price', lookup_key: 'magpiereply_growth_yearly' } },
      { id: 'si_ai', object: 'subscription_item',
        price: { id: 'price_b', object: 'price', lookup_key: 'magpiereply_growth_ai_conversations_yearly' } },
      { id: 'si_seat', object: 'subscription_item', quantity: 4,
        price: { id: 'price_c', object: 'price', lookup_key: 'magpiereply_extra_seat_yearly' } }
    ]
    body = { id: 'sub_1', object: 'subscription', customer: 'cus_1', status: status, cancel_at_period_end: cancel_at_period_end,
             metadata: metadata, items: { object: 'list', data: items } }
    stub_request(:get, 'https://api.stripe.com/v1/subscriptions/sub_1')
      .to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: body.to_json)
  end

  it 'copies the plan, seats and period from Stripe' do
    stub_subscription(status: 'active', cancel_at_period_end: true)

    billing = with_modified_env(**billing_env) { described_class.new.sync('sub_1') }

    expect(billing).to have_attributes(
      plan: 'growth', interval: 'year', extra_seats: 4, subscription_status: 'active', stripe_customer_id: 'cus_1',
      stripe_subscription_id: 'sub_1', current_period_start: period_start, current_period_end: period_end, cancel_at_period_end: true
    )
    expect(billing.seat_limit).to eq(14)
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
end
