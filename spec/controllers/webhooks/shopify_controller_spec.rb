require 'rails_helper'

RSpec.describe Webhooks::ShopifyController, type: :request do
  let(:account) { create(:account) }
  let(:hook) { create(:integrations_hook, :shopify, account: account, reference_id: shop_domain) }
  let(:shop_domain) { 'feature-gated-shop.myshopify.com' }
  let(:client_secret) { 'shopify-client-secret' }
  let(:payload) { { shop_domain: shop_domain } }
  let(:topic) { 'shop/redact' }
  let(:triggered_at) { '2026-07-29T10:01:00.123456789Z' }
  let(:body) { payload.to_json }
  let(:headers) do
    {
      'CONTENT_TYPE' => 'application/json',
      'X-Shopify-Topic' => topic,
      'X-Shopify-Triggered-At' => triggered_at,
      'X-Shopify-Hmac-SHA256' => Base64.strict_encode64(OpenSSL::HMAC.digest('SHA256', client_secret, body))
    }
  end

  before do
    account.enable_features!('shopify_integration')
    allow(GlobalConfigService).to receive(:load).and_call_original
    InstallationConfig.where(name: 'ENABLE_SHOPIFY_INTEGRATION').first_or_initialize.update!(value: true)
    allow(GlobalConfigService).to receive(:load)
      .with('SHOPIFY_CLIENT_SECRET', nil)
      .and_return(client_secret)
  end

  it 'processes the webhook when both feature gates are enabled' do
    hook

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.to change(Integrations::Hook, :count).by(-1)

    expect(response).to have_http_status(:ok)
  end

  it 'processes redaction when the installation switch is disabled' do
    hook
    InstallationConfig.where(name: 'ENABLE_SHOPIFY_INTEGRATION').first_or_initialize.update!(value: false)

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.to change(Integrations::Hook, :count).by(-1)

    expect(response).to have_http_status(:ok)
  end

  it 'invalidates pending installations during shop redaction even when no hook exists' do
    expect(Shopify::PendingInstallation).to receive(:invalidate_shop!).with(shop: shop_domain)

    post '/webhooks/shopify', params: body, headers: headers

    expect(response).to have_http_status(:ok)
  end

  it 'authenticates and acknowledges every compliance topic when the installation switch is disabled' do
    InstallationConfig.where(name: 'ENABLE_SHOPIFY_INTEGRATION').first_or_initialize.update!(value: false)

    Webhooks::ShopifyController::COMPLIANCE_TOPICS.each do |topic|
      headers['X-Shopify-Topic'] = topic

      post '/webhooks/shopify', params: body, headers: headers

      expect(response).to have_http_status(:ok)
    end
  end

  it 'processes redaction when the account feature is disabled' do
    hook
    account.disable_features!('shopify_integration')

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.to change(Integrations::Hook, :count).by(-1)

    expect(response).to have_http_status(:ok)
  end

  it 'raises a retryable failure when a matching hook appears during cleanup' do
    hook
    inserted_hook = nil
    hooks = Integrations::Hook.where(app_id: 'shopify', reference_id: shop_domain)

    allow(Integrations::Hook).to receive(:where)
      .with(app_id: 'shopify', reference_id: shop_domain)
      .and_return(hooks)
    allow(hooks).to receive(:with_shopify_custom_app_id)
      .with(nil)
      .and_return(hooks)
    allow(hooks).to receive(:find_each) do |&block|
      block.call(hook)
      inserted_hook ||= create(:integrations_hook, :shopify, account: create(:account), reference_id: shop_domain)
    end

    post '/webhooks/shopify', params: body, headers: headers

    expect(response).to have_http_status(:internal_server_error)
    expect(inserted_hook).not_to be_persisted
    expect(hook.reload).to be_persisted
  end

  it 'does not remove custom-app hooks through the public webhook' do
    hook.update!(settings: { custom_app_id: 123 })

    expect { post '/webhooks/shopify', params: body, headers: headers }.not_to change(Integrations::Hook, :count)
    expect(response).to have_http_status(:ok)
  end

  context 'with a custom app' do
    let(:custom_app) do
      Shopify::CustomApp.create!(
        account: account, shop_domain: shop_domain, client_id: 'custom-client', client_secret: client_secret,
        install_url: 'https://admin.shopify.com/store/feature-gated-shop/oauth/install_custom_app?client_id=custom-client&signature=test'
      )
    end

    before do
      skip('encryption keys missing; see run_mfa_spec workflow') unless Chatwoot.encryption_configured?
    end

    it 'keeps a customer request to the account the custom app belongs to' do
      create(:integrations_hook, :shopify, account: account, reference_id: shop_domain,
                                           settings: { custom_app_id: custom_app.id, scope: 'read_orders' })
      headers['X-Shopify-Topic'] = 'customers/redact'

      expect { post "/webhooks/shopify/accounts/#{account.id}", params: body, headers: headers }
        .to have_enqueued_job(Shopify::PrivacyRequestJob).with('customers/redact', anything, account_ids: [account.id], magpie: false)
    end

    [:matching, :other_app, :other_account].each do |ownership|
      it "preserves custom webhook isolation for #{ownership}" do
        custom_app
        hook_account = ownership == :other_account ? create(:account) : account
        hook_app_id = ownership == :other_app ? custom_app.id + 1 : custom_app.id
        owned_hook = create(:integrations_hook, :shopify, account: hook_account, reference_id: shop_domain,
                                                          settings: { custom_app_id: hook_app_id, scope: 'read_orders' })

        post "/webhooks/shopify/accounts/#{account.id}", params: body, headers: headers

        expect(response).to have_http_status(:ok)
        expect(Integrations::Hook.exists?(owned_hook.id)).to eq(ownership != :matching)
      end
    end
  end

  context 'with a customer privacy request' do
    let(:customer) { { id: 191_167, email: 'kim@example.com', phone: '+15556251199' } }
    let(:payload) { { shop_id: 95_478, shop_domain: shop_domain.upcase, customer: customer, orders_to_redact: [299_938] } }
    let(:queued) { { 'shop' => shop_domain, 'customer' => customer.stringify_keys, 'triggered_at' => triggered_at } }

    %w[customers/data_request customers/redact].each do |privacy_topic|
      it "answers #{privacy_topic} at once and does the work in the background" do
        hook
        headers['X-Shopify-Topic'] = privacy_topic

        expect { post '/webhooks/shopify', params: body, headers: headers }
          .to have_enqueued_job(Shopify::PrivacyRequestJob).with(privacy_topic, queued, account_ids: [account.id], magpie: true)

        expect(response).to have_http_status(:ok)
        expect(response.body).to be_blank
        expect(hook.reload).to be_persisted
      end
    end

    it 'queues nothing when the signature is wrong' do
      headers.merge!('X-Shopify-Topic' => 'customers/redact', 'X-Shopify-Hmac-SHA256' => 'invalid')
      expect { post '/webhooks/shopify', params: body, headers: headers }.not_to have_enqueued_job(Shopify::PrivacyRequestJob)
      expect(response).to have_http_status(:unauthorized)
    end

    it 'accepts a request without a customer' do
      no_customer = { shop_domain: shop_domain }.to_json
      headers.merge!('X-Shopify-Topic' => 'customers/redact',
                     'X-Shopify-Hmac-SHA256' => Base64.strict_encode64(OpenSSL::HMAC.digest('SHA256', client_secret, no_customer)))
      expect { post '/webhooks/shopify', params: no_customer, headers: headers }
        .to have_enqueued_job(Shopify::PrivacyRequestJob).with('customers/redact', queued.merge('customer' => {}), account_ids: [], magpie: true)
      expect(response).to have_http_status(:ok)
    end
  end

  it "also deletes the store's data from Magpie on shop/redact" do
    expect { post '/webhooks/shopify', params: body, headers: headers }
      .to have_enqueued_job(Shopify::PrivacyRequestJob)
      .with('shop/redact', { 'shop' => shop_domain, 'customer' => {}, 'triggered_at' => triggered_at }, account_ids: [], magpie: true)
  end

  it 'ignores a delayed redaction from before the current installation' do
    hook.update!(
      settings: hook.settings.merge(
        'connected_at' => (Time.iso8601(triggered_at) + 1.minute).iso8601(6)
      )
    )

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.not_to change(Integrations::Hook, :count)

    expect(hook.reload).to be_enabled
    expect(response).to have_http_status(:ok)
  end

  it 'delegates redaction deletion to the locked lifecycle' do
    hook
    uninstallation_service = instance_double(Shopify::UninstallationService)
    allow(uninstallation_service).to receive(:perform) do
      hook.destroy!
      :uninstalled
    end
    allow(Shopify::UninstallationService).to receive(:new)
      .with(hook: hook, occurred_at: Time.iso8601(triggered_at), delete_hook: true)
      .and_return(uninstallation_service)

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.to change(Integrations::Hook, :count).by(-1)

    expect(uninstallation_service).to have_received(:perform)
    expect(response).to have_http_status(:ok)
  end

  it 'does not process normal events when the installation switch is disabled' do
    headers['X-Shopify-Topic'] = 'orders/create'
    InstallationConfig.where(name: 'ENABLE_SHOPIFY_INTEGRATION').first_or_initialize.update!(value: false)

    post '/webhooks/shopify', params: body, headers: headers

    expect(response).to have_http_status(:not_found)
  end

  it 'rejects an invalid HMAC without changing account data' do
    hook
    headers['X-Shopify-Hmac-SHA256'] = 'invalid'

    expect do
      post '/webhooks/shopify', params: body, headers: headers
    end.not_to change(Integrations::Hook, :count)

    expect(response).to have_http_status(:unauthorized)
  end

  context 'with an app/uninstalled webhook' do
    let(:topic) { 'app/uninstalled' }
    let(:payload) { { myshopify_domain: shop_domain.upcase } }
    let(:uninstallation_service) { instance_double(Shopify::UninstallationService, perform: nil) }

    it 'delegates the matching hook to the uninstallation lifecycle' do
      hook
      allow(Shopify::UninstallationService).to receive(:new)
        .with(hook: hook, occurred_at: Time.iso8601(triggered_at))
        .and_return(uninstallation_service)

      post '/webhooks/shopify', params: body, headers: headers

      expect(uninstallation_service).to have_received(:perform)
      expect(response).to have_http_status(:ok)
    end

    it 'invalidates pending installations even when no hook exists' do
      expect(Shopify::PendingInstallation).to receive(:invalidate_shop!).with(shop: shop_domain.upcase)

      post '/webhooks/shopify', params: body, headers: headers

      expect(response).to have_http_status(:ok)
    end

    it 'delegates uninstall cleanup when the installation switch is disabled' do
      hook
      InstallationConfig.where(name: 'ENABLE_SHOPIFY_INTEGRATION').first_or_initialize.update!(value: false)
      allow(Shopify::UninstallationService).to receive(:new)
        .with(hook: hook, occurred_at: Time.iso8601(triggered_at))
        .and_return(uninstallation_service)

      post '/webhooks/shopify', params: body, headers: headers

      expect(uninstallation_service).to have_received(:perform)
      expect(response).to have_http_status(:ok)
    end

    it 'ignores an invalid shop domain' do
      allow(Shopify::UninstallationService).to receive(:new)
      invalid_payload = { myshopify_domain: 'not-a-shop.example.com' }.to_json
      invalid_headers = headers.merge(
        'X-Shopify-Hmac-SHA256' => Base64.strict_encode64(
          OpenSSL::HMAC.digest('SHA256', client_secret, invalid_payload)
        )
      )

      post '/webhooks/shopify', params: invalid_payload, headers: invalid_headers

      expect(Shopify::UninstallationService).not_to have_received(:new)
      expect(response).to have_http_status(:ok)
    end
  end
end
