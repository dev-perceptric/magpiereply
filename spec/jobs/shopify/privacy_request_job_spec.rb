require 'rails_helper'

RSpec.describe Shopify::PrivacyRequestJob do
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40 } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:shop) { 'acme.myshopify.com' }
  let(:customer) { { 'id' => 191_167, 'email' => 'kim@example.com', 'phone' => '+15556251199' } }
  let(:request) { { 'shop' => shop, 'customer' => customer, 'triggered_at' => '2026-12-20T10:00:00.123456789Z' } }

  def perform(topic, account_ids: [], magpie: true)
    with_modified_env(**env) { described_class.new.perform(topic, request, account_ids: account_ids, magpie: magpie) }
  end

  %w[customers/data_request customers/redact].each do |topic|
    it "starts one #{topic} job for each account that connected the store" do
      stub_request(:post, "#{agent_url}/internal/shopify/accounts").with(body: { shop: shop }.to_json)
                                                                   .to_return(status: 200, headers: json, body: { account_ids: [4, 7] }.to_json)

      perform(topic, account_ids: [7, 9])

      jobs = ActiveJob::Base.queue_adapter.enqueued_jobs.select { |job| job['job_class'] == 'Shopify::CustomerPrivacyJob' }
      expect(jobs.map { |job| job['arguments'].first(3) }).to eq([[7, topic, shop], [9, topic, shop], [4, topic, shop]])
      expect(jobs.map { |job| job['arguments'].last.slice(*customer.keys) }.uniq).to eq([customer])
    end
  end

  it "asks Magpie to delete the store's data" do
    redact = stub_request(:post, "#{agent_url}/internal/shopify/shop-redact")
             .with(body: { shop: shop, triggered_at: '2026-12-20T10:00:00.123456789Z' }.to_json)
             .to_return(status: 200, headers: json, body: { account_ids: [4] }.to_json)

    expect { perform('shop/redact') }.not_to have_enqueued_job(Shopify::CustomerPrivacyJob)
    expect(redact).to have_been_requested.once
  end

  it 'leaves Magpie out for a custom app, which only covers its own account' do
    expect { perform('customers/redact', account_ids: [9], magpie: false) }.to have_enqueued_job(Shopify::CustomerPrivacyJob).once
    expect { perform('shop/redact', magpie: false) }.not_to raise_error
  end

  it 'works where Magpie AI is not set up' do
    with_modified_env(MAGPIE_AGENT_URL: nil, MAGPIE_AGENT_KEY: nil) do
      expect { described_class.new.perform('customers/redact', request, account_ids: [9], magpie: true) }
        .to have_enqueued_job(Shopify::CustomerPrivacyJob).once
      expect { described_class.new.perform('shop/redact', request, account_ids: [], magpie: true) }.not_to raise_error
    end
  end

  it 'tries again later when Magpie is unreachable, and keeps the customer out of the logs' do
    stub_request(:post, "#{agent_url}/internal/shopify/shop-redact").to_timeout
    with_modified_env(**env) do
      expect { described_class.perform_now('shop/redact', request, account_ids: [], magpie: true) }.to have_enqueued_job(described_class).once
    end
    expect(described_class.log_arguments).to be(false)
    expect(Shopify::CustomerPrivacyJob.log_arguments).to be(false)
  end
end
