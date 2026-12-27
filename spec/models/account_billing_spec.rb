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
    expect(billing.ai_conversation_limit).to eq(300)
    expect(billing).not_to be_locked
  end

  it 'locks once the trial ends without a plan' do
    billing = billing_with(trial_ends_at: 1.minute.ago)

    expect(billing).to be_locked
    expect(billing.state).to eq('locked')
  end

  it 'stays open on an active, trialing or past due subscription' do
    %w[active past_due].each do |status|
      billing = billing_with(trial_ends_at: 1.day.ago, **subscription(subscription_status: status))

      expect(billing).not_to be_locked
      expect(billing.ai_conversation_limit).to eq(1000)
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

  it 'never locks or limits a free account' do
    billing = billing_with(trial_ends_at: 1.year.ago, exempt: true)

    expect(billing).not_to be_locked
    expect(billing.state).to eq('exempt')
    expect(billing.ai_conversation_limit).to be_nil
    expect(billing.covers?(create(:conversation, account: account))).to be(true)
  end

  it 'starts AI conversations again every month, on a yearly plan too' do
    billing = billing_with(**subscription(interval: 'year', current_period_start: Time.utc(2026, 1, 31, 9)))

    { [2026, 2, 10] => [[2026, 1, 31], [2026, 2, 28]], [2026, 3, 30] => [[2026, 2, 28], [2026, 3, 31]],
      [2026, 12, 31] => [[2026, 12, 31], [2027, 1, 31]] }.each do |today, (from, to)|
      travel_to(Time.utc(*today, 12)) do
        expect([billing.usage_period_start, billing.usage_period_end]).to eq([Time.utc(*from, 9), Time.utc(*to, 9)])
      end
    end
  end

  it 'counts AI conversations since the start of the month' do
    billing = billing_with(**subscription(current_period_start: 2.days.ago))
    old = create(:conversation, account: account)
    recent = create(:conversation, account: account)
    AiConversationUsage.create!(account: account, conversation: old, created_at: 5.days.ago)
    AiConversationUsage.create!(account: account, conversation: recent)

    expect(billing.ai_conversations_used).to eq(1)
  end

  it 'covers only the conversations Magpie already started once the amount is used up' do
    stub_const('Magpie::Billing::Plans::PLANS', { 'starter' => { ai_conversations: 1 } })
    billing = billing_with(trial_ends_at: 3.days.from_now)
    started = create(:conversation, account: account)
    fresh = create(:conversation, account: account)

    expect(billing.covers?(fresh)).to be(true)
    AiConversationUsage.create!(account: account, conversation: started)
    expect(billing.covers?(fresh)).to be(false)
    expect(billing.covers?(started)).to be(true)
  end

  it 'tells the agent service when the plan changes, and forgets the last usage email' do
    billing = billing_with(trial_ends_at: 3.days.from_now, usage_notice_percent: 100, usage_notice_at: Time.current)

    expect { billing.update!(trial_ends_at: 5.days.from_now) }.not_to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob)
    expect { billing.update!(**subscription) }.to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob).with(account)
    expect(billing).to have_attributes(usage_notice_percent: nil, usage_notice_at: nil)
  end
end
