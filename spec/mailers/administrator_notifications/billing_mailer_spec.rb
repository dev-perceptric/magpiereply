require 'rails_helper'

RSpec.describe AdministratorNotifications::BillingMailer do
  let(:account) { create(:account, name: 'Acme') }
  let(:admin) { create(:user, :administrator, account: account) }
  let(:billing) do
    AccountBilling.create!(account: account, stripe_subscription_id: 'sub_1', subscription_status: 'active', plan: 'growth', interval: 'month',
                           current_period_start: 1.day.ago)
  end
  let(:class_instance) { described_class.new }

  before do
    admin
    allow(described_class).to receive(:new).and_return(class_instance)
    allow(class_instance).to receive(:smtp_config_set_or_development?).and_return(true)
  end

  def mail(percent)
    described_class.with(account: account).credits_used(billing, percent)
  end

  it 'warns administrators at 80% with a way to a bigger plan' do
    message = mail(80)

    expect(message.to).to eq([admin.email])
    expect(message.subject).to eq("You've used 80% of your credits")
    expect(message.body.encoded).to include('of its 1,000 credits', "/app/accounts/#{account.id}/settings/billing",
                                            'buy extra credits', 'price stays the same')
  end

  it 'says what happens at 100%, and offers the largest plan extra credits' do
    billing.update!(plan: 'business')
    body = mail(100).body.encoded

    expect(body).to include('used all 3,000 of its credits', 'passes new conversations to your team', 'takes a message', 'buy extra credits')
    expect(body).not_to include('move to a bigger plan')
  end

  it 'asks a team on a trial to choose a plan' do
    billing.update!(subscription_status: 'canceled', trial_ends_at: 5.days.from_now)

    expect(mail(100).body.encoded).to include('used all 300', 'choose a plan', 'bigger than Starter', 'free trial')
  end

  describe 'trial emails' do
    let(:billing) { AccountBilling.create!(account: account, trial_ends_at: 3.days.from_now - 20.minutes) }

    it 'says when the trial ends, and that choosing early keeps the free days' do
      message = described_class.with(account: account).trial_ending(billing)

      expect(message.to).to eq([admin.email])
      expect(message.subject).to eq('Your MagpieReply trial ends in 3 days')
      expect(message.body.encoded).to include('Acme', I18n.l(billing.trial_ends_at.to_date, format: :long), 'keep your free days',
                                              "/app/accounts/#{account.id}/settings/billing")
      billing.update!(trial_ends_at: 5.hours.from_now)
      expect(described_class.with(account: account).trial_ending(billing).subject).to eq('Your MagpieReply trial ends in 1 day')
    end

    it 'says the trial has ended and how to open the account again' do
      billing.update!(trial_ends_at: 1.hour.ago)
      message = described_class.with(account: account).trial_ended(billing)

      expect(message.subject).to eq('Your MagpieReply trial has ended')
      expect(message.body.encoded).to include('Acme', 'locked', 'still arrive', "/app/accounts/#{account.id}/settings/billing")
    end
  end
end
