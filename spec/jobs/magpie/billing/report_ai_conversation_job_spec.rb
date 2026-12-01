require 'rails_helper'

RSpec.describe Magpie::Billing::ReportAiConversationJob do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }
  let(:account) { with_modified_env(**billing_env) { create(:account) } }
  let(:conversation) { create(:conversation, account: account) }
  let(:usage) { AiConversationUsage.create!(account: account, conversation: conversation) }

  it 'sends the conversation to the Stripe meter once, by conversation' do
    account.billing.update!(stripe_customer_id: 'cus_1', stripe_subscription_id: 'sub_1', subscription_status: 'active',
                            plan: 'starter', interval: 'month')
    meter = stub_request(:post, 'https://api.stripe.com/v1/billing/meter_events')
            .with(body: hash_including('event_name' => 'magpiereply_ai_conversation',
                                       'identifier' => "ai-conversation-#{conversation.id}",
                                       'payload' => { 'stripe_customer_id' => 'cus_1', 'value' => '1' }))
            .to_return(status: 200, headers: { 'Content-Type' => 'application/json' }, body: { object: 'billing.meter_event' }.to_json)

    with_modified_env(**billing_env) { described_class.perform_now(usage.id) }

    expect(meter).to have_been_requested
    expect(usage.reload.reported_at).to be_present
  end

  it 'keeps trial conversations local' do
    with_modified_env(**billing_env) { described_class.perform_now(usage.id) }

    expect(a_request(:post, /api\.stripe\.com/)).not_to have_been_made
    expect(usage.reload.reported_at).to be_nil
  end
end
