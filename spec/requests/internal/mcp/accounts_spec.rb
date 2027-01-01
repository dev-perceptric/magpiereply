require 'rails_helper'

RSpec.describe 'Making an account from an AI app', type: :request do
  include_context 'with an MCP connection'

  before { allow(GlobalConfigService).to receive(:account_signup_enabled?).and_return(true) }

  def create_account(name = 'Capybaroar')
    post '/internal/mcp/accounts', params: { name: name }, headers: mcp_headers, as: :json
  end

  def made_account
    Account.find(response.parsed_body['account']['id'])
  end

  context 'when the agent service answers' do
    let!(:connect) { stub_connect }

    before { stub_state(connected: true) }

    it 'makes an account with Magpie connected and its trial started' do
      freeze_time
      with_modified_env(BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie') { create_account(' Capybaroar ') }

      expect(response).to have_http_status(:created)
      expect(response.parsed_body).to eq(
        'account' => { 'id' => made_account.id, 'name' => 'Capybaroar' },
        'created' => true,
        'connected' => true,
        'trial_ends_at' => 14.days.from_now.as_json,
        'url' => "https://app.example.com/app/accounts/#{made_account.id}/ai-agent"
      )
      expect(made_account.administrators).to eq([user])
      expect(made_account.custom_attributes).to eq('created_via' => 'mcp')
      # The plan reaches the agent service too, so the trial had started before the account was connected.
      expect(connect.with { |request| JSON.parse(request.body)['plan']['ai_budget_usd'].present? }).to have_been_requested.once
    end

    it 'has no trial while billing is off' do
      create_account

      expect(response.parsed_body).to include('created' => true, 'trial_ends_at' => nil)
    end

    it 'leaves the person as they were and writes them nothing' do
      access_token

      expect { create_account }.to not_change { user.reload.attributes }.and(not_change(User, :count))
      expect(response).to have_http_status(:created)
      expect(ActionMailer::MailDeliveryJob).not_to have_been_enqueued
      expect(access_token.reload).to be_accessible
      expect(Current.account).to be_nil
    end

    it 'connects the account after the person is unlocked' do
      transactions = ActiveRecord::Base.connection.open_transactions
      during_connect = nil
      connect.with { during_connect = ActiveRecord::Base.connection.open_transactions }

      create_account

      expect(response.parsed_body['connected']).to be(true)
      expect(during_connect).to eq(transactions)
    end

    it 'returns the same one on a retry' do
      create_account('École Capy')
      first = made_account

      expect { create_account("  éCOLE capy\n") }.not_to change(Account, :count)
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to include('account' => { 'id' => first.id, 'name' => 'École Capy' }, 'created' => false, 'connected' => true)
      expect(connect).to have_been_requested.once
    end

    it "makes a new one when they can't manage the account with that name" do
      create(:account, name: 'Capybaroar')
      create(:account_user, user: user, account: create(:account, name: 'Capybaroar'), role: :agent)

      create_account

      expect(response).to have_http_status(:created)
    end

    it 'stops at the daily limit, except for a retry' do
      10.times { |number| create_account("Brand #{number}") }
      expect(response).to have_http_status(:created)

      expect { create_account('Brand 10') }.not_to change(Account, :count)
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body).to eq('error' => 'You can add 10 accounts a day this way. Try again tomorrow.')

      create_account('Brand 9')
      expect(response).to have_http_status(:ok)

      travel 25.hours
      access_token.update!(created_at: Time.current)
      create_account('Brand 10')
      expect(response).to have_http_status(:created)
    end

    it "doesn't count accounts made another way" do
      10.times { create(:account_user, user: user, account: create(:account), role: :administrator) }

      create_account

      expect(response).to have_http_status(:created)
    end

    it 'checks the name' do
      problems = { ' ' => "Name can't be blank.", nil => "Name can't be blank.", ['Capybaroar'] => "Name can't be blank.",
                   ('a' * 201) => 'Use a name of up to 200 characters.', ('😀' * 201) => 'Use a name of up to 200 characters.' }

      problems.each do |name, sentence|
        expect { create_account(name) }.not_to change(Account, :count)
        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body).to eq('error' => sentence)
      end
    end

    it 'takes the longest name the agent service can connect' do
      ["#{'a' * 200}  ", '😀' * 200].each do |name|
        create_account(name)
        expect(response).to have_http_status(:created)
      end
    end

    it 'follows the sign-up switch' do
      allow(GlobalConfigService).to receive(:account_signup_enabled?).and_return(false)

      expect { create_account }.not_to change(Account, :count)
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body).to eq('error' => 'New accounts are turned off on this installation.')
    end

    context 'without magpie:manage' do
      let(:scopes) { 'magpie:read magpie:suggest' }

      it 'needs the scope' do
        expect { create_account }.not_to change(Account, :count)
        expect(response).to have_http_status(:forbidden)
        expect(response.parsed_body).to eq('error' => "This connection can't make changes in your accounts. Connect your AI app again to allow it.")
      end
    end
  end

  it 'survives an unreachable agent service, and connects on the next try' do
    stub_request(:post, %r{/connect\z}).to_timeout
    create_account

    expect(response).to have_http_status(:created)
    expect(response.parsed_body).to include('created' => true, 'connected' => false)
    first = made_account

    stub_state(connected: false)
    stub_connect
    create_account

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include('account' => { 'id' => first.id, 'name' => 'Capybaroar' }, 'created' => false, 'connected' => true)
    expect(first.agent_bots.count).to eq(1)
  end

  it "says Magpie isn't connected yet when another request never finishes connecting it" do
    account = create(:account, name: 'Capybaroar')
    create(:account_user, user: user, account: account, role: :administrator)

    while_connecting(account) { create_account }

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include('created' => false, 'connected' => false)
    expect(account.agent_bots.count).to eq(0)
  end

  describe 'a person without two-factor authentication, when one of their accounts requires it' do
    before do
      allow(Chatwoot).to receive(:mfa_enabled?).and_return(true)
      stub_state(connected: true)
      stub_connect
      create(:account_user, user: user, account: create(:account, enforce_mfa: true), role: :agent)
    end

    it 'has to turn it on first' do
      expect { create_account }.not_to change(Account, :count)
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body).to eq(
        'error' => 'One of your accounts requires two-factor authentication. Turn it on in your MagpieReply profile settings first.'
      )
    end

    it 'can make an account once it is on, or when they sign in with SAML' do
      user.update!(otp_required_for_login: true)
      create_account('With two factors')
      expect(response).to have_http_status(:created)

      user.update!(otp_required_for_login: false, provider: 'saml')
      create_account('With SAML')
      expect(response).to have_http_status(:created)
    end
  end

  # Each request gets its own database connection, so what they save is really committed and has to be cleaned up.
  describe 'two retries at once' do
    self.use_transactional_tests = false

    # The agent service takes a moment to connect an account, and only then says it is connected.
    let!(:connect) do
      connected = false
      stub_request(:get, %r{\A#{agent_url}/internal/accounts/\d+\z}).to_return do
        { status: 200, headers: json, body: { connected: connected }.to_json }
      end
      stub_connect.with do
        sleep 0.5
        connected = true
      end
    end

    before do
      # Long enough for the second request to look for the account before the first one has made it.
      allow(AccountBuilder).to receive(:new).and_wrap_original do |build, **attributes|
        sleep 0.5
        build.call(**attributes)
      end
    end

    after do
      accounts = user.accounts.to_a
      AccessToken.where(owner: [user, *AgentBot.where(account: accounts)]).delete_all
      [AgentBot, DashboardApp, NotificationSetting, AccountUser].each { |model| model.where(account: accounts).delete_all }
      accounts.each(&:destroy!)
      access_token.application.destroy!
      user.destroy!
    end

    it 'answers the same account to both, connected once' do
      headers = mcp_headers
      answers = Array.new(2) do
        Thread.new do
          session = open_session
          session.post('/internal/mcp/accounts', params: { name: 'Capybaroar' }, headers: headers, as: :json)
          session.response.parsed_body
        end
      end.map(&:value)

      expect(answers.pluck('created')).to contain_exactly(true, false)
      expect(answers.map { |answer| answer['account']['id'] }).to eq([user.accounts.sole.id] * 2)
      expect(answers.pluck('connected')).to eq([true, true])
      expect(connect).to have_been_requested.once
      expect(user.accounts.sole.agent_bots.count).to eq(1)
    end
  end
end
