require 'rails_helper'

RSpec.describe Magpie::McpConnection do
  describe '.accounts_for' do
    let(:user) { create(:user) }
    let!(:account) { account_with(role: :administrator) }

    def account_with(role:, **attributes)
      create(:account, **attributes).tap { |account| create(:account_user, user: user, account: account, role: role) }
    end

    it 'gives a relation of the active accounts the person administers' do
      create(:account)
      account_with(role: :agent)
      account_with(role: :administrator, status: :suspended)

      accounts = described_class.accounts_for(user)

      expect(accounts).to be_a(ActiveRecord::Relation)
      expect(accounts).to contain_exactly(account)
    end

    it 'includes accounts they join later and drops ones where they lose the role' do
      later = account_with(role: :administrator)
      expect(described_class.accounts_for(user)).to contain_exactly(account, later)

      later.account_users.find_by!(user: user).agent!
      expect(described_class.accounts_for(user)).to contain_exactly(account)
    end

    it 'keeps an account without any settings' do
      account.update_columns(settings: nil) # rubocop:disable Rails/SkipsModelValidations

      expect(described_class.accounts_for(user)).to contain_exactly(account)
    end

    context 'when an account requires MFA' do
      let!(:strict_account) { account_with(role: :administrator, enforce_mfa: true) }

      it 'leaves it out while the person has none' do
        expect(described_class.accounts_for(user)).to contain_exactly(account)
      end

      it 'includes it once the person has MFA' do
        user.update!(otp_required_for_login: true, otp_secret: User.generate_otp_secret)

        expect(described_class.accounts_for(user)).to contain_exactly(account, strict_account)
      end

      it 'includes it for a person who signs in with SAML' do
        user.update!(provider: 'saml')

        expect(described_class.accounts_for(user)).to contain_exactly(account, strict_account)
      end

      it 'includes it when this installation has no MFA' do
        allow(Chatwoot).to receive(:mfa_enabled?).and_return(false)

        expect(described_class.accounts_for(user)).to contain_exactly(account, strict_account)
      end
    end
  end
end
