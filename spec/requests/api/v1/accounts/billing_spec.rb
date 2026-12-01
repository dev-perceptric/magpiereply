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

  def subscription_body(plan_key:, ai_key:, seat_key: nil, seats: 0)
    items = [
      { id: 'si_plan', object: 'subscription_item', quantity: 1, current_period_start: 1.day.ago.to_i,
        current_period_end: 29.days.from_now.to_i, price: { id: "price_#{plan_key}", object: 'price', lookup_key: plan_key } },
      { id: 'si_ai', object: 'subscription_item', price: { id: "price_#{ai_key}", object: 'price', lookup_key: ai_key } }
    ]
    if seat_key
      items << { id: 'si_seat', object: 'subscription_item', quantity: seats,
                 price: { id: "price_#{seat_key}", object: 'price', lookup_key: seat_key } }
    end
    { id: 'sub_1', object: 'subscription', customer: 'cus_1', status: 'active', cancel_at_period_end: false,
      metadata: { account_id: account.id.to_s }, items: { object: 'list', data: items } }.to_json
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

  it 'shows the trial, seats and AI conversations' do
    with_modified_env(**billing_env) { get path, headers: admin.create_new_auth_token, as: :json }

    body = response.parsed_body
    expect(body).to include('state' => 'trialing', 'plan' => 'starter', 'interval' => 'month')
    expect(body['seats']).to eq('limit' => 3, 'extra' => 0, 'used' => 1)
    expect(body['ai_conversations']).to eq('included' => 300, 'used' => 0)
    expect(body['plans'].pluck('name')).to eq(%w[starter growth])
  end

  it 'starts Checkout with the plan and its AI conversation price, making the Stripe customer once' do
    stub_prices
    customer = stub_request(:post, 'https://api.stripe.com/v1/customers')
               .to_return(status: 200, headers: json_headers, body: { id: 'cus_new', object: 'customer' }.to_json)
    checkout = stub_request(:post, 'https://api.stripe.com/v1/checkout/sessions')
               .to_return(status: 200, headers: json_headers,
                          body: { id: 'cs_1', object: 'checkout.session', url: 'https://checkout.stripe.com/c/pay/cs_1' }.to_json)

    with_modified_env(**billing_env) do
      post "#{path}/checkout", params: { plan: 'growth', interval: 'year' }, headers: admin.create_new_auth_token, as: :json
      post "#{path}/checkout", params: { plan: 'growth', interval: 'year' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response.parsed_body).to eq('url' => 'https://checkout.stripe.com/c/pay/cs_1')
    expect(customer).to have_been_requested.once
    expect(account.billing.reload.stripe_customer_id).to eq('cus_new')
    expect(checkout.with do |request|
      form = Rack::Utils.parse_nested_query(request.body)
      form['customer'] == 'cus_new' && form['mode'] == 'subscription' &&
        form['line_items'] == { '0' => { 'price' => 'price_magpiereply_growth_yearly', 'quantity' => '1' },
                                '1' => { 'price' => 'price_magpiereply_growth_ai_conversations_yearly' } } &&
        form['success_url'] == "https://app.example.com/app/accounts/#{account.id}/settings/billing?checkout=success"
    end).to have_been_requested.twice
  end

  it 'refuses an unknown plan' do
    with_modified_env(**billing_env) do
      post "#{path}/checkout", params: { plan: 'scale', interval: 'month' }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'moves a subscription to Growth with two extra seats' do
    subscribe
    stub_prices
    stub_request(:get, 'https://api.stripe.com/v1/subscriptions/sub_1')
      .to_return(status: 200, headers: json_headers,
                 body: subscription_body(plan_key: 'magpiereply_starter_monthly', ai_key: 'magpiereply_starter_ai_conversations_monthly'))
      .then.to_return(status: 200, headers: json_headers,
                      body: subscription_body(plan_key: 'magpiereply_growth_monthly', ai_key: 'magpiereply_growth_ai_conversations_monthly',
                                              seat_key: 'magpiereply_extra_seat_monthly', seats: 2))
    update = stub_request(:post, 'https://api.stripe.com/v1/subscriptions/sub_1')
             .to_return(status: 200, headers: json_headers, body: { id: 'sub_1', object: 'subscription' }.to_json)

    with_modified_env(**billing_env) do
      patch path, params: { plan: 'growth', interval: 'month', extra_seats: 2 }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:success)
    expect(response.parsed_body).to include('plan' => 'growth', 'state' => 'subscribed')
    expect(response.parsed_body['seats']).to include('limit' => 12, 'extra' => 2)
    expect(update.with do |request|
      Rack::Utils.parse_nested_query(request.body)['items'] == {
        '0' => { 'id' => 'si_plan', 'price' => 'price_magpiereply_growth_monthly' },
        '1' => { 'id' => 'si_ai', 'price' => 'price_magpiereply_growth_ai_conversations_monthly' },
        '2' => { 'price' => 'price_magpiereply_extra_seat_monthly', 'quantity' => '2' }
      }
    end).to have_been_requested
  end

  it 'refuses fewer seats than the people on the account' do
    subscribe(plan: 'growth')
    create_list(:user, 4, account: account, role: :agent)

    with_modified_env(**billing_env) do
      patch path, params: { plan: 'starter', interval: 'month', extra_seats: 0 }, headers: admin.create_new_auth_token, as: :json
    end

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body['error']).to include('3 seats', '5 people')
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
