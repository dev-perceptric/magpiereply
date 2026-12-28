require 'rails_helper'

RSpec.describe 'Stripe billing webhooks', type: :request do
  let(:secret) { 'whsec_magpie' }
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie', BILLING_STRIPE_WEBHOOK_SECRET: secret } }

  def signed_post(payload, signing_secret: secret)
    body = payload.to_json
    timestamp = Time.now.to_i
    signature = Stripe::Webhook::Signature.compute_signature(Time.zone.at(timestamp), body, signing_secret)
    post '/webhooks/magpie_billing', params: body,
                                     headers: { 'Content-Type' => 'application/json', 'Stripe-Signature' => "t=#{timestamp},v1=#{signature}" }
  end

  def event(type, object)
    { id: 'evt_1', object: 'event', type: type, data: { object: object } }
  end

  it 'syncs the subscription named by a subscription event' do
    with_modified_env(**billing_env) do
      expect { signed_post(event('customer.subscription.updated', { id: 'sub_1', object: 'subscription' })) }
        .to have_enqueued_job(Magpie::Billing::SubscriptionSyncJob).with('sub_1')
    end

    expect(response).to have_http_status(:ok)
  end

  it 'syncs the new subscription when Checkout completes' do
    with_modified_env(**billing_env) do
      session = { id: 'cs_1', object: 'checkout.session', mode: 'subscription', subscription: 'sub_2' }
      expect { signed_post(event('checkout.session.completed', session)) }
        .to have_enqueued_job(Magpie::Billing::SubscriptionSyncJob).with('sub_2')
    end
  end

  it 'adds credits when their payment goes through, at once or later' do
    paid = { id: 'cs_2', object: 'checkout.session', mode: 'payment', subscription: nil }

    with_modified_env(**billing_env) do
      %w[checkout.session.completed checkout.session.async_payment_succeeded].each do |type|
        expect { signed_post(event(type, paid)) }.to have_enqueued_job(Magpie::Billing::CreditPurchaseSyncJob).with('cs_2')
      end
    end
  end

  it 'ignores other events' do
    with_modified_env(**billing_env) do
      expect { signed_post(event('invoice.paid', { id: 'in_1', object: 'invoice' })) }
        .not_to have_enqueued_job(Magpie::Billing::SubscriptionSyncJob)
    end

    expect(response).to have_http_status(:ok)
  end

  it 'refuses a bad signature' do
    with_modified_env(**billing_env) do
      expect { signed_post(event('customer.subscription.updated', { id: 'sub_1' }), signing_secret: 'whsec_other') }
        .not_to have_enqueued_job(Magpie::Billing::SubscriptionSyncJob)
    end

    expect(response).to have_http_status(:bad_request)
  end

  it 'is not there when billing is off' do
    signed_post(event('customer.subscription.updated', { id: 'sub_1' }))

    expect(response).to have_http_status(:not_found)
  end
end
