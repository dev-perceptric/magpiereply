require 'rails_helper'

RSpec.describe 'Settings: Billing', type: :request do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie', FRONTEND_URL: 'https://app.example.com' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:path) { "/api/v1/accounts/#{account.id}/billing" }
  let(:json_headers) { { 'Content-Type' => 'application/json' } }

  # Each price's id is its lookup key with "price_" in front, so tests can read which price was used.
  def stub_prices
    stub_request(:get, %r{\Ahttps://api\.stripe\.com/v1/prices}).to_return do |request|
      lookup_key = Rack::Utils.parse_nested_query(URI(request.uri.to_s).query)['lookup_keys'].first
      { status: 200, headers: json_headers,
        body: { object: 'list', data: [{ id: "price_#{lookup_key}", object: 'price', lookup_key: lookup_key }] }.to_json }
    end
  end

  def subscription_body(plan_key)
    { id: 'sub_1', object: 'subscription', customer: 'cus_1', status: 'active', cancel_at_period_end: false,
      metadata: { account_id: account.id.to_s },
      items: { object: 'list', data: [
        { id: 'si_plan', object: 'subscription_item', quantity: 1, current_period_start: 1.day.ago.to_i,
          current_period_end: 29.days.from_now.to_i, price: { id: "price_#{plan_key}", object: 'price', lookup_key: plan_key } }
      ] } }.to_json
  end

  def subscribe(plan: 'starter', interval: 'month')
    account.billing.update!(stripe_customer_id: 'cus_1', stripe_subscription_id: 'sub_1', subscription_status: 'active',
                            plan: plan, interval: interval)
  end

  it 'is not there when billing is off' do
    account.billing.destroy!
    get path, headers: admin.create_new_auth_token, as: :json

    expect(response).to have_http_status(:not_found)
  end

  it 'is for administrators only' do
    with_modified_env(**billing_env) { get path, headers: agent.create_new_auth_token, as: :json }

    expect(response).to have_http_status(:unauthorized)
  end

  it 'shows the trial, its credits and the plans to choose from' do
    with_modified_env(**billing_env) { get path, headers: admin.create_new_auth_token, as: :json }

    body = response.parsed_body
    expect(body).to include('state' => 'trialing', 'plan' => 'starter', 'interval' => 'month')
    expect(body['credits']).to eq('limit' => 300, 'used' => 0, 'left' => 300, 'bought' => 0, 'chats' => 0, 'call_minutes' => 0,
                                  'resets_at' => account.billing.usage_period_end.to_i)
    expect(body['credit_pack']).to eq('credits' => 100, 'price' => 20)
    expect(body['plans'].pluck('name', 'credits', 'staff_uses')).to eq(
      [['starter', 300, 300], ['growth', 1000, 1000], ['business', 3000, 3000]]
    )
  end

  it 'starts Checkout with the plan as its only price, making the Stripe customer once' do
    stub_prices
    customer = stub_request(:post, 'https://api.stripe.com/v1/customers')
               .to_return(status: 200, headers: json_headers, body: { id: 'cus_new', object: 'customer' }.to_json)
    checkout = stub_request(:post, 'https://api.stripe.com/v1/checkout/sessions')
               .to_return(status: 200, headers: json_headers,
                          body: { id: 'cs_1', object: 'checkout.session', url: 'https://checkout.stripe.com/c/pay/cs_1' }.to_json)

    with_modified_env(**billing_env) do
      post "#{path}/checkout", params: { plan: 'business', interval: 'year' }, headers: admin.create_new_auth_token, as: :json
      post "#{path}/checkout", params: { plan: 'business', interval: 'year' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response.parsed_body).to eq('url' => 'https://checkout.stripe.com/c/pay/cs_1')
    expect(customer).to have_been_requested.once
    expect(account.billing.reload.stripe_customer_id).to eq('cus_new')
    expect(checkout.with do |request|
      form = Rack::Utils.parse_nested_query(request.body)
      form['customer'] == 'cus_new' && form['mode'] == 'subscription' &&
        form['line_items'] == { '0' => { 'price' => 'price_magpiereply_business_yearly', 'quantity' => '1' } } &&
        form['success_url'] == "https://app.example.com/app/accounts/#{account.id}/settings/billing?checkout=success"
    end).to have_been_requested.twice
  end

  describe 'when the first payment is due' do
    let(:sent_trial_ends) { [] }

    before do
      stub_prices
      account.billing.update!(stripe_customer_id: 'cus_1')
      stub_request(:post, 'https://api.stripe.com/v1/checkout/sessions').to_return do |request|
        sent_trial_ends << Rack::Utils.parse_nested_query(request.body)['subscription_data']['trial_end']
        { status: 200, headers: json_headers, body: { object: 'checkout.session', url: 'https://checkout.stripe.com/c/1' }.to_json }
      end
    end

    # What the Billing page shows, and what Checkout asks Stripe for.
    def first_charge
      with_modified_env(**billing_env) do
        get path, headers: admin.create_new_auth_token, as: :json
        shown = response.parsed_body['first_charge_at']
        post "#{path}/checkout", params: { plan: 'growth', interval: 'month' }, headers: admin.create_new_auth_token, as: :json
        [shown, sent_trial_ends.last&.to_i]
      end
    end

    it 'keeps the rest of the trial' do
      account.billing.update!(trial_ends_at: 5.days.from_now)

      expect(first_charge).to eq([account.billing.trial_ends_at.to_i] * 2)
    end

    it 'waits 49 hours in the last two days of the trial' do
      account.billing.update!(trial_ends_at: 1.hour.from_now)

      expect(first_charge).to all(be_within(10).of(49.hours.from_now.to_i))
    end

    it 'charges right away after the trial, or after an earlier subscription' do
      account.billing.update!(trial_ends_at: 1.minute.ago)
      expect(first_charge).to eq([nil, nil])

      account.billing.update!(trial_ends_at: 5.days.from_now, stripe_subscription_id: 'sub_1', subscription_status: 'canceled')
      expect(first_charge).to eq([nil, nil])
    end
  end

  it 'refuses a second subscription during the free days' do
    subscribe
    account.billing.update!(subscription_status: 'trialing')

    with_modified_env(**billing_env) do
      post "#{path}/checkout", params: { plan: 'growth', interval: 'month' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'keeps the free days when the plan changes before the first payment' do
    subscribe
    stub_prices
    trial_end = 5.days.from_now.to_i
    before = JSON.parse(subscription_body('magpiereply_starter_monthly')).merge(status: 'trialing', trial_end: trial_end).to_json
    stub_request(:get, 'https://api.stripe.com/v1/subscriptions/sub_1').to_return(status: 200, headers: json_headers, body: before)
    update = stub_request(:post, 'https://api.stripe.com/v1/subscriptions/sub_1')
             .to_return(status: 200, headers: json_headers, body: { id: 'sub_1', object: 'subscription' }.to_json)

    with_modified_env(**billing_env) do
      patch path, params: { plan: 'starter', interval: 'year' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:success)
    expect(update.with { |request| Rack::Utils.parse_nested_query(request.body)['trial_end'] == trial_end.to_s }).to have_been_requested
  end

  it 'refuses an unknown plan' do
    with_modified_env(**billing_env) do
      post "#{path}/checkout", params: { plan: 'scale', interval: 'month' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'moves a subscription to Growth, whatever the size of the team' do
    subscribe
    create_list(:user, 4, account: account, role: :agent)
    stub_prices
    stub_request(:get, 'https://api.stripe.com/v1/subscriptions/sub_1')
      .to_return(status: 200, headers: json_headers, body: subscription_body('magpiereply_starter_monthly'))
      .then.to_return(status: 200, headers: json_headers, body: subscription_body('magpiereply_growth_monthly'))
    update = stub_request(:post, 'https://api.stripe.com/v1/subscriptions/sub_1')
             .to_return(status: 200, headers: json_headers, body: { id: 'sub_1', object: 'subscription' }.to_json)

    with_modified_env(**billing_env) do
      patch path, params: { plan: 'growth', interval: 'month' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:success)
    expect(response.parsed_body).to include('plan' => 'growth', 'state' => 'subscribed')
    expect(response.parsed_body['credits']).to include('limit' => 1000)
    expect(update.with do |request|
      sent = Rack::Utils.parse_nested_query(request.body)
      sent['items'] == { '0' => { 'id' => 'si_plan', 'price' => 'price_magpiereply_growth_monthly' } } && !sent.key?('trial_end')
    end).to have_been_requested
  end

  it 'starts a single payment for extra credits, for a team with a plan' do
    stub_prices
    checkout = stub_request(:post, 'https://api.stripe.com/v1/checkout/sessions')
               .to_return(status: 200, headers: json_headers, body: { object: 'checkout.session', url: 'https://checkout.stripe.com/c/2' }.to_json)
    buy = -> { with_modified_env(**billing_env) { post "#{path}/credits", headers: admin.create_new_auth_token, as: :json } }

    buy.call
    expect(response).to have_http_status(:unprocessable_entity)

    subscribe
    buy.call
    expect(response.parsed_body).to eq('url' => 'https://checkout.stripe.com/c/2')
    expect(checkout.with do |request|
      sent = Rack::Utils.parse_nested_query(request.body)
      sent.values_at('mode', 'client_reference_id') == ['payment', account.id.to_s] &&
        sent['line_items']['0']['price'] == 'price_magpiereply_credits_100' && !sent.key?('subscription_data')
    end).to have_been_requested.once
  end

  it 'opens the billing portal for an account with a Stripe customer' do
    subscribe
    stub_request(:post, 'https://api.stripe.com/v1/billing_portal/sessions')
      .with(body: hash_including('customer' => 'cus_1'))
      .to_return(status: 200, headers: json_headers, body: { object: 'billing_portal.session', url: 'https://billing.stripe.com/p/1' }.to_json)

    with_modified_env(**billing_env) { post "#{path}/portal", headers: admin.create_new_auth_token, as: :json }

    expect(response.parsed_body).to eq('url' => 'https://billing.stripe.com/p/1')
  end

  context 'when the trial has ended without a plan' do
    before { account.billing.update!(trial_ends_at: 1.minute.ago) }

    it 'closes the rest of the account API with 402' do
      with_modified_env(**billing_env) do
        get "/api/v1/accounts/#{account.id}/agents", headers: admin.create_new_auth_token, as: :json
      end

      expect(response).to have_http_status(:payment_required)
      expect(response.parsed_body['billing_locked']).to be(true)
    end

    it 'keeps the Billing page open so an administrator can pick a plan' do
      with_modified_env(**billing_env) { get path, headers: admin.create_new_auth_token, as: :json }

      expect(response).to have_http_status(:success)
      expect(response.parsed_body['state']).to eq('locked')
    end

    it 'tells the dashboard the account is locked' do
      with_modified_env(**billing_env) { get '/api/v1/profile', headers: admin.create_new_auth_token, as: :json }

      expect(response.parsed_body['accounts'].first['billing_locked']).to be(true)
    end
  end
end
