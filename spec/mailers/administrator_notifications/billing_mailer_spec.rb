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
    described_class.with(account: account).ai_conversations_used(billing, percent)
  end

  it 'warns administrators at 80% with a way to a bigger plan' do
    message = mail(80)

    expect(message.to).to eq([admin.email])
    expect(message.subject).to eq("You've used 80% of this month's AI conversations")
    expect(message.body.encoded).to include('of the 1,000 AI conversations', "/app/accounts/#{account.id}/settings/billing", 'nothing extra to pay')
  end

  it 'says what happens at 100%, and points the largest plan to us' do
    billing.update!(plan: 'business')
    body = mail(100).body.encoded

    expect(body).to include('used all 3,000 AI conversations', 'passes new conversations to your team', 'mailto:hello@magpiereply.com')
    expect(body).not_to include('move to a bigger plan')
  end

  it 'asks a team on a trial to choose a plan' do
    billing.update!(subscription_status: 'canceled', trial_ends_at: 5.days.from_now)

    expect(mail(100).body.encoded).to include('used all 300', 'choose a plan')
  end
end
