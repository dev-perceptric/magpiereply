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

  it 'never limits teammates' do
    with_modified_env(**billing_env) do
      account = create(:account)
      create_list(:user, 4, account: account, role: :agent)

      expect(account.usage_limits[:agents]).to eq(ChatwootApp.max_limit.to_i)
      builder = AgentBuilder.new(email: 'fifth@example.com', name: 'Fifth', inviter: account.users.first, account: account)
      expect { builder.perform }.to change(account.account_users, :count).by(1)
    end
  end

  it 'covers every conversation when billing is off or the account has no billing record' do
    account = create(:account)
    conversation = create(:conversation, account: account)

    expect(account.plan_covers?(conversation)).to be(true)
    expect(with_modified_env(**billing_env) { account.plan_covers?(conversation) }).to be(true)
  end

  it 'is locked only while billing is on' do
    account = with_modified_env(**billing_env) { create(:account) }
    account.billing.update!(trial_ends_at: 1.day.ago)

    expect(with_modified_env(**billing_env) { account.billing_locked? }).to be(true)
    expect(account.billing_locked?).to be(false)
  end
end
