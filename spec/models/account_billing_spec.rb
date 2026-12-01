require 'rails_helper'

RSpec.describe AccountBilling do
  let(:account) { create(:account) }

  def billing_with(**attributes)
    described_class.create!(account: account, **attributes)
  end

  def subscription(**attributes)
    { stripe_subscription_id: 'sub_1', stripe_customer_id: 'cus_1', subscription_status: 'active', plan: 'growth',
      interval: 'month' }.merge(attributes)
  end

  it 'is trialing on the Starter plan until the trial ends' do
    billing = billing_with(trial_ends_at: 3.days.from_now)

    expect(billing.state).to eq('trialing')
    expect(billing.seat_limit).to eq(3)
    expect(billing.included_ai_conversations).to eq(300)
    expect(billing).not_to be_locked
  end

  it 'locks once the trial ends without a plan' do
    billing = billing_with(trial_ends_at: 1.minute.ago)

    expect(billing).to be_locked
    expect(billing.state).to eq('locked')
  end

  it 'stays open on an active, trialing or past due subscription and adds extra seats' do
    %w[active past_due].each do |status|
      billing = billing_with(trial_ends_at: 1.day.ago, extra_seats: 2, **subscription(subscription_status: status))

      expect(billing).not_to be_locked
      expect(billing.seat_limit).to eq(12)
      billing.destroy!
    end
  end

  it 'locks when the subscription is canceled or unpaid' do
    %w[canceled unpaid incomplete_expired].each do |status|
      billing = billing_with(trial_ends_at: 1.day.ago, **subscription(subscription_status: status))

      expect(billing).to be_locked
      billing.destroy!
    end
  end

  it 'includes twelve months of AI conversations on a yearly plan' do
    billing = billing_with(**subscription(interval: 'year'))

    expect(billing.included_ai_conversations).to eq(12_000)
  end

  it 'never locks an exempt account and uses its seat override' do
    billing = billing_with(trial_ends_at: 1.year.ago, exempt: true, seat_limit_override: 40)

    expect(billing).not_to be_locked
    expect(billing.state).to eq('exempt')
    expect(billing.seat_limit).to eq(40)
  end

  it 'counts AI conversations since the start of the billing period' do
    billing = billing_with(**subscription(current_period_start: 2.days.ago))
    old = create(:conversation, account: account)
    recent = create(:conversation, account: account)
    AiConversationUsage.create!(account: account, conversation: old, created_at: 5.days.ago)
    AiConversationUsage.create!(account: account, conversation: recent)

    expect(billing.ai_conversations_used).to eq(1)
  end
end
