require 'rails_helper'

RSpec.describe AccountBillable do
  let(:billing_env) { { BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie' } }

  it 'starts a 14-day trial for a new account when billing is on' do
    account = with_modified_env(**billing_env) { create(:account) }

    expect(account.billing.trial_ends_at).to be_within(1.minute).of(14.days.from_now)
  end

  it 'starts no trial and keeps the default limits when billing is off' do
    account = create(:account)

    expect(account.billing).to be_nil
    expect(account.billing_locked?).to be(false)
    expect(account.usage_limits[:agents]).to eq(ChatwootApp.max_limit.to_i)
  end

  it 'limits agents to the plan seats when billing is on' do
    with_modified_env(**billing_env) do
      account = create(:account)

      expect(account.usage_limits[:agents]).to eq(3)
    end
  end

  it 'refuses a fourth agent on a trial' do
    with_modified_env(**billing_env) do
      account = create(:account)
      create_list(:user, 3, account: account, role: :agent)

      builder = AgentBuilder.new(email: 'fourth@example.com', name: 'Fourth', inviter: account.users.first, account: account)
      expect { builder.perform }.to raise_error(AgentBuilder::LimitExceededError)
    end
  end

  it 'is locked only while billing is on' do
    account = with_modified_env(**billing_env) { create(:account) }
    account.billing.update!(trial_ends_at: 1.day.ago)

    expect(with_modified_env(**billing_env) { account.billing_locked? }).to be(true)
    expect(account.billing_locked?).to be(false)
  end
end
