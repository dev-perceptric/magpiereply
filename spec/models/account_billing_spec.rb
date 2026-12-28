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
    expect(billing.credit_limit).to eq(300)
    expect(billing).not_to be_locked
  end

  it 'locks once the trial ends without a plan' do
    billing = billing_with(trial_ends_at: 1.minute.ago)

    expect(billing).to be_locked
    expect(billing.state).to eq('locked')
  end

  it 'stays open on an active, trialing or past due subscription' do
    %w[active trialing past_due].each do |status|
      billing = billing_with(trial_ends_at: 1.day.ago, **subscription(subscription_status: status))

      expect(billing).not_to be_locked
      expect(billing.credit_limit).to eq(1000)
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
    expect(billing.credit_limit).to be_nil
    expect(billing.covers?(create(:conversation, account: account))).to be(true)
  end

  it 'starts credits again every month, on a yearly plan too' do
    billing = billing_with(**subscription(interval: 'year', current_period_start: Time.utc(2026, 1, 31, 9)))

    { [2026, 2, 10] => [[2026, 1, 31], [2026, 2, 28]], [2026, 3, 30] => [[2026, 2, 28], [2026, 3, 31]],
      [2026, 12, 31] => [[2026, 12, 31], [2027, 1, 31]] }.each do |today, (from, to)|
      travel_to(Time.utc(*today, 12)) do
        expect([billing.usage_period_start, billing.usage_period_end]).to eq([Time.utc(*from, 9), Time.utc(*to, 9)])
      end
    end
  end

  it 'counts credits since the start of the month' do
    billing = billing_with(**subscription(current_period_start: 2.days.ago))
    old = create(:conversation, account: account)
    recent = create(:conversation, account: account)
    AiConversationUsage.create!(account: account, conversation: old, created_at: 5.days.ago)
    AiConversationUsage.create!(account: account, conversation: recent)
    AiConversationUsage.create!(account: account, conversation: create(:conversation, account: account), kind: 'call', credits: 4)

    expect(billing.credits_used).to eq(5)
    expect(billing.credits_used('call')).to eq(4)
    expect(billing.credits_left).to eq(995)
  end

  it 'covers only the conversations Magpie already started once the amount is used up' do
    stub_const('Magpie::Billing::Plans::PLANS', { 'starter' => { credits: 1 } })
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

    expect { billing.update!(cancel_at_period_end: true) }.not_to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob)
    expect { billing.update!(trial_ends_at: 5.days.from_now) }.to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob)
    expect { billing.update!(**subscription) }.to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob).with(account)
    expect(billing).to have_attributes(usage_notice_percent: nil, usage_notice_at: nil)
  end

  describe 'the first payment' do
    it 'waits for the end of the trial, and at least 49 hours' do
      freeze_time do
        billing = billing_with(trial_ends_at: 5.days.from_now)
        expect(billing.first_charge_at).to eq(5.days.from_now)

        billing.update!(trial_ends_at: 1.hour.from_now)
        expect(billing.first_charge_at).to eq(49.hours.from_now)
      end
    end

    it 'is due right away once the trial is over, or after an earlier subscription' do
      billing = billing_with(trial_ends_at: 1.minute.ago)
      expect(billing.first_charge_at).to be_nil

      billing.update!(trial_ends_at: 5.days.from_now, **subscription(subscription_status: 'trialing'))
      expect(billing.first_charge_at).to be_nil
      billing.update!(subscription_status: 'canceled')
      expect(billing.first_charge_at).to be_nil
    end
  end

  describe 'a plan picked during the trial' do
    let(:billing) { billing_with(trial_ends_at: 9.days.from_now, created_at: 5.days.ago) }

    def pick(plan)
      billing.update!(**subscription(plan: plan, subscription_status: 'trialing', current_period_start: Time.current,
                                     current_period_end: 9.days.from_now))
    end

    def use(amount)
      billing.use_credits(conversation_id: create(:conversation, account: account).id, kind: 'call', amount: amount)
    end

    it "opens the plan's limits, less the credits the trial used" do
      travel_to(1.day.ago) { use(300) }
      expect(billing).to be_out_of_credits

      pick('growth')

      expect(billing).to have_attributes(state: 'subscribed', locked?: false, credit_limit: 1000, credits_used: 300, credits_left: 700,
                                         calls_limited_between: [nil, nil])
      expect(billing.usage_period_end).to eq(billing.current_period_end)
    end

    it 'does not give the same 300 credits twice, and starts a new month with the first payment' do
      travel_to(1.day.ago) { use(300) }
      pick('starter')
      expect(billing.credits_left).to eq(0)

      travel(9.days + 1.minute) do
        billing.update!(subscription_status: 'active', current_period_start: 1.minute.ago, current_period_end: 1.month.from_now)
        expect(billing).to have_attributes(credits_used: 0, credits_left: 300)
      end
    end

    it 'locks when it is canceled as the free days end, and stays open while the card is tried again' do
      pick('growth')

      travel(9.days + 1.minute) do
        billing.update!(subscription_status: 'past_due')
        expect(billing).not_to be_locked
        billing.update!(subscription_status: 'canceled')
        expect(billing).to be_locked
      end
    end
  end

  describe 'using credits' do
    let(:billing) { billing_with(**subscription(plan: 'starter', current_period_start: 2.days.ago)) }

    before { stub_const('Magpie::Billing::Plans::PLANS', { 'starter' => { credits: 10, staff_uses: 5, ai_budget_usd: 40 } }) }

    def use(amount, kind: 'call')
      billing.use_credits(conversation_id: create(:conversation, account: account).id, kind: kind, amount: amount)
    end

    it "uses the month's credits before bought ones, and never more than there are" do
      billing.update!(bought_credits: 5)

      expect(use(8)).to have_attributes(credits: 8, bought_credits: 0)
      expect(use(4)).to have_attributes(credits: 4, bought_credits: 2)
      expect(billing).to have_attributes(credits_left: 3, bought_credits: 3)
      expect(use(9)).to have_attributes(credits: 3, bought_credits: 3)
      expect(billing).to have_attributes(credits_left: 0, credits_used: 15, out_of_credits?: true)
    end

    it 'keeps bought credits for the next month' do
      billing.update!(bought_credits: 5)
      use(12)

      travel_to(1.month.from_now) { expect(billing).to have_attributes(credits_used: 0, credits_left: 13) }
    end

    it "raises what Magpie's AI work may cost with bought credits, used or not" do
      expect(billing.ai_budget_usd).to eq(40)
      billing.update!(bought_credits: 100)
      use(60)
      expect(billing.ai_budget_usd).to eq(52)
    end

    it 'limits calls only while there are no credits, and tells the agent service when more are bought' do
      expect(billing.calls_limited_between).to eq([nil, nil])
      use(10)
      from, to = billing.calls_limited_between
      expect(from).to be_within(5.seconds).of(Time.current)
      expect(to).to eq(billing.usage_period_end)

      billing.update!(usage_notice_percent: 100, usage_notice_at: Time.current)
      expect { billing.update!(bought_credits: 100) }.to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob).with(account)
      expect(billing).to have_attributes(calls_limited_between: [nil, nil], usage_notice_percent: nil)
    end

    it 'does not tell the agent service each time a bought credit is used' do
      billing.update!(bought_credits: 5)
      expect { use(12) }.not_to have_enqueued_job(Magpie::Billing::SyncAgentPlanJob)
    end
  end

  it 'limits calls from the end of a trial, and while the account is locked' do
    billing = billing_with(trial_ends_at: 3.days.from_now)
    expect(billing.calls_limited_between).to eq([billing.trial_ends_at, nil])

    billing.update!(trial_ends_at: 1.day.ago)
    expect(billing.calls_limited_between).to match([be_within(5.seconds).of(Time.current), nil])
  end
end
