require 'rails_helper'

RSpec.describe Magpie::McpConnection do
  describe '.find' do
    let(:resource) { 'https://agent.example.com/mcp' }
    let(:user) { create(:user) }
    let(:client) do
      Doorkeeper::Application.create!(
        name: 'claude.ai: Claude Code', uid: 'https://claude.ai/oauth/claude-code-client-metadata', redirect_uri: 'http://localhost/callback',
        scopes: Magpie::McpOauth::SCOPES.join(' '), confidential: false, client_id_metadata_materialized_at: Time.current
      )
    end

    around { |example| with_modified_env(MAGPIE_MCP_URL: resource) { example.run } }

    def create_token(**attributes)
      Doorkeeper::AccessToken.create!(
        application: client, resource_owner_id: user.id, scopes: 'magpie:read magpie:suggest', expires_in: 3600, resource: resource, **attributes
      )
    end

    def find_by(access_token)
      described_class.find(access_token.plaintext_token)
    end

    it 'knows the person, the AI app and what it may do' do
      connection = find_by(create_token)

      expect(connection.user).to eq(user)
      expect(connection.client_name).to eq('Claude Code')
      expect(connection.scopes).to eq(%w[magpie:read magpie:suggest])
      expect(connection.allows?('magpie:suggest')).to be(true)
      expect(connection.allows?('magpie:manage')).to be(false)
    end

    it 'gives only accounts the person manages' do
      account = create(:account)
      account_user = create(:account_user, user: user, account: account, role: :administrator)
      connection = find_by(create_token)

      expect(connection.account(account.id)).to eq(account)
      expect { connection.account(create(:account).id) }.to raise_error(ActiveRecord::RecordNotFound)

      account_user.agent!
      expect { connection.account(account.id) }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'refuses an unknown or missing token' do
      expect(described_class.find('unknown')).to be_nil
      expect(described_class.find('')).to be_nil
      expect(described_class.find(nil)).to be_nil
    end

    it 'refuses an expired or revoked token' do
      access_token = create_token

      travel_to(61.minutes.from_now) { expect(find_by(access_token)).to be_nil }
      expect(find_by(access_token)).to be_present
      access_token.revoke
      expect(find_by(access_token)).to be_nil
    end

    it 'refuses a token for anything but exactly this resource' do
      ['https://other.example.com/mcp', "#{resource}/", 'https://agent.example.com', '', nil].each do |other|
        expect(find_by(create_token(resource: other))).to be_nil
      end
    end

    it 'refuses a token without a resource when this installation has none either' do
      access_token = create_token(resource: nil)

      with_modified_env(MAGPIE_MCP_URL: nil) { expect(find_by(access_token)).to be_nil }
    end

    it 'refuses an AI app whose host is no longer allowed' do
      access_token = create_token

      with_modified_env(MCP_CLIENT_HOSTS: 'chatgpt.com') { expect(find_by(access_token)).to be_nil }
      expect(find_by(access_token)).to be_present
    end
  end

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

      # It's off on an installation without encryption keys, such as CI.
      before { allow(Chatwoot).to receive(:mfa_enabled?).and_return(true) }

      it 'leaves it out while the person has none' do
        expect(described_class.accounts_for(user)).to contain_exactly(account)
      end

      it 'includes it once the person has MFA' do
        user.update!(otp_required_for_login: true)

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
