require 'rails_helper'

RSpec.describe Magpie::Billing::CreditPurchaseSync do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }

  def sync(payment_status: 'paid', mode: 'payment', lookup_key: 'magpiereply_credits_100')
    item = { id: 'li_1', object: 'item', quantity: 3, price: { id: 'price_c', object: 'price', lookup_key: lookup_key } }
    body = { id: 'cs_1', object: 'checkout.session', mode: mode, payment_status: payment_status, client_reference_id: account.id.to_s,
             line_items: { object: 'list', data: [item] } }
    stub_request(:get, 'https://api.stripe.com/v1/checkout/sessions/cs_1').with(query: { expand: ['line_items'] })
                                                                          .to_return(status: 200, headers: { 'Content-Type' => 'application/json' },
                                                                                     body: body.to_json)
    with_modified_env(**billing_env) { described_class.new.sync('cs_1') }
  end

  def bought_credits
    account.billing.reload.bought_credits
  end

  it 'adds the packs a team paid for once, however often Stripe says so' do
    2.times { sync }

    expect(bought_credits).to eq(300)
    expect(account.credit_purchases.pluck(:credits)).to eq([300])
  end

  it 'adds nothing before the payment clears, or for anything else' do
    sync(payment_status: 'unpaid')
    sync(mode: 'subscription')
    sync(lookup_key: 'something_else')

    expect(bought_credits).to eq(0)
  end
end
