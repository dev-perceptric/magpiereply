require 'rails_helper'

RSpec.describe 'Adding a chat widget from an AI app', type: :request do
  include_context 'with an MCP connection'

  let!(:account) { connected_account('Capybaroar') }
  let(:website) { 'https://capybaroar.example.com/shop' }
  let(:no_answer) do
    "The widget is there, but Magpie AI didn't answer, so its mode isn't known or on yet. Call this again with the same website_url."
  end
  let(:inboxes_url) { %r{\A#{agent_url}/internal/accounts/#{account.id}/inboxes/\d+\z} }

  def create_widget(account_id: account.id, **attributes)
    post "/internal/mcp/accounts/#{account_id}/chat_widgets", params: { website_url: website, **attributes }, headers: mcp_headers, as: :json
  end

  def made_inbox
    account.inboxes.find(response.parsed_body['inbox']['id'])
  end

  # A widget Magpie was put on before the link held a copy of its mode.
  def link_without_copy
    widget = create(:channel_widget, account: account, website_url: website)
    create(:agent_bot_inbox, inbox: widget.inbox, agent_bot: account.agent_bots.sole, settings: {})
  end

  def stub_account(mode:, inboxes:)
    body = { connected: true, mode: mode, inbox_ids: inboxes.pluck(:inbox_id), inboxes: inboxes }
    stub_request(:get, "#{agent_url}/internal/accounts/#{account.id}").to_return(status: 200, headers: json, body: body.to_json)
  end

  # The agent service saves the mode it's sent and answers with the channel's row.
  def stub_mode
    stub_request(:put, inboxes_url).to_return do |request|
      row = { inbox_id: request.uri.path.split('/').last.to_i, mode: JSON.parse(request.body)['mode'], hours: 'anytime' }
      { status: 200, headers: json, body: row.to_json }
    end
  end

  context 'when the agent service answers' do
    let!(:set_mode) { stub_mode }

    before { stub_state(connected: true) }

    it 'makes a widget in Draft' do
      create_widget(name: ' Capy shop ', welcome_title: 'Hi there', welcome_tagline: 'Ask us anything', color: '#12AB9f')

      expect(response).to have_http_status(:created)
      widget = Channel::WebWidget.sole
      expect(response.parsed_body).to eq(
        'inbox' => { 'id' => widget.inbox.id, 'name' => 'Capy shop' },
        'created' => true,
        'magpie_mode' => 'draft',
        'magpie_problem' => nil,
        'script' => widget.web_widget_script
      )
      expect(response.parsed_body['script']).to include(widget.website_token, 'https://app.example.com')
      expect(widget).to have_attributes(account: account, website_url: website, welcome_title: 'Hi there', welcome_tagline: 'Ask us anything',
                                        widget_color: '#12AB9f')
      expect(widget.inbox.agent_bot.name).to eq(Magpie::AiAgent::BOT_NAME)
    end

    it 'adds the person to it, so they hear about new chats' do
      create_widget

      expect(made_inbox.members).to eq([user])
    end

    it 'never starts in Auto and ignores what it does not know' do
      create_widget(mode: 'auto', magpie_mode: 'auto', hmac_mandatory: true, greeting_enabled: true)

      expect(response.parsed_body['magpie_mode']).to eq('draft')
      expect(set_mode.with(body: { mode: 'draft' }.to_json)).to have_been_requested.once
      expect(made_inbox).to have_attributes(greeting_enabled: false)
      expect(made_inbox.channel.hmac_mandatory).to be(false)
    end

    it "fills in what's missing" do
      create_widget(name: ' ', color: '')

      expect(made_inbox.name).to eq('capybaroar.example.com')
      expect(made_inbox.channel).to have_attributes(widget_color: '#0b8168', welcome_title: nil, welcome_tagline: nil)
    end

    it 'turns Draft on after the account is unlocked' do
      transactions = ActiveRecord::Base.connection.open_transactions
      during_call = nil
      set_mode.with { during_call = ActiveRecord::Base.connection.open_transactions }

      create_widget

      expect(response.parsed_body['magpie_mode']).to eq('draft')
      expect(during_call).to eq(transactions)
    end

    it 'returns the same one on a retry, in the mode the team chose' do
      create_widget
      first = made_inbox
      first.agent_bot_inbox.update!(settings: { mode: 'auto' })

      ["#{website}/", 'HTTPS://Capybaroar.Example.com/shop', 'http://capybaroar.example.com:80/shop', " #{website}?ref=ad#top "].each do |address|
        expect { create_widget(website_url: address, name: 'Another name') }.not_to change(Inbox, :count)
        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to eq(
          'inbox' => { 'id' => first.id, 'name' => 'capybaroar.example.com' }, 'created' => false, 'magpie_mode' => 'auto',
          'magpie_problem' => nil, 'script' => first.channel.web_widget_script
        )
      end
      expect(set_mode).to have_been_requested.once
    end

    it 'makes another one for another path, host or port' do
      create_widget

      %w[https://capybaroar.example.com https://capybaroar.example.com/Shop https://www.capybaroar.example.com/shop
         https://capybaroar.example.com:8443/shop].each do |address|
        create_widget(website_url: address)
        expect(response).to have_http_status(:created)
      end
    end

    it 'finds a widget from the dashboard, where people can leave out https://' do
      create(:channel_widget, account: account, website_url: 'not a website')
      widget = create(:channel_widget, account: account, website_url: 'Capybaroar.example.com/shop/')

      create_widget

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to include('created' => false, 'magpie_mode' => 'draft')
      expect(made_inbox).to eq(widget.inbox)
    end

    it "doesn't find another account's widget" do
      create(:channel_widget, website_url: website)

      create_widget

      expect(response).to have_http_status(:created)
    end

    it "leaves the team's own bot in place" do
      widget = create(:channel_widget, account: account, website_url: website)
      link = create(:agent_bot_inbox, inbox: widget.inbox, agent_bot: create(:agent_bot, account: account, name: 'Our bot'))

      expect { create_widget }.not_to(change { link.reload.attributes })
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to include(
        'created' => false, 'magpie_mode' => nil,
        'magpie_problem' => "Magpie wasn't turned on, because another bot answers there. A person can change that in the inbox's settings."
      )
      expect(set_mode).not_to have_been_requested
    end

    it 'asks the agent service for a mode the link has no copy of, and changes nothing' do
      link = link_without_copy
      other = { inbox_id: create(:inbox, account: account).id, mode: 'draft' }
      answers = {
        'auto' => { mode: 'draft', inboxes: [other, { inbox_id: link.inbox_id, mode: 'auto' }] },
        'draft' => { mode: 'draft', inboxes: [{ inbox_id: link.inbox_id, mode: 'draft' }] },
        # The agent service leaves out the channels that are off.
        'off' => { mode: 'draft', inboxes: [other] }
      }

      answers.each do |mode, answer|
        stub_account(**answer)
        expect { create_widget }.not_to(change { link.reload.attributes })
        expect(response).to have_http_status(:ok)
        expect(response.parsed_body).to include('created' => false, 'magpie_mode' => mode, 'magpie_problem' => nil)
      end

      stub_account(mode: 'off', inboxes: [{ inbox_id: link.inbox_id, mode: 'auto' }])
      create_widget
      expect(response.parsed_body['magpie_mode']).to eq('off')
      expect(set_mode).not_to have_been_requested
    end

    it "says so when it can't read a mode the link has no copy of" do
      link_without_copy
      stub_request(:get, "#{agent_url}/internal/accounts/#{account.id}").to_timeout

      create_widget

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body).to include('created' => false, 'magpie_mode' => nil, 'magpie_problem' => no_answer)
      expect(set_mode).not_to have_been_requested
    end

    it 'checks the website' do
      ['ftp://capybaroar.example.com', 'javascript:alert(1)', 'capybaroar.example.com', 'https://', 'https://capy baroar.com', '', nil,
       [website]].each do |address|
        expect { create_widget(website_url: address) }.not_to change(Channel::WebWidget, :count)
        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body).to eq('error' => 'Send a website address that starts with https:// or http://.')
      end
    end

    it 'checks the color' do
      ['green', '#0b816', '#0b81688', '0b8168', "#0b8168\n;", '#gggggg'].each do |color|
        expect { create_widget(color: color) }.not_to change(Channel::WebWidget, :count)
        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body).to eq('error' => 'Send the color as a hex code with six digits, like #0b8168.')
      end
    end

    it 'checks how long the texts are' do
      long = 'a' * 256
      problems = { { name: long } => 'Name', { welcome_title: long } => 'Welcome title', { welcome_tagline: long } => 'Welcome tagline',
                   { website_url: "#{website}/#{long}" } => 'Website url' }

      problems.each do |attributes, field|
        expect { create_widget(**attributes) }.not_to change(Channel::WebWidget, :count)
        expect(response).to have_http_status(:unprocessable_entity)
        expect(response.parsed_body).to eq('error' => "#{field} is too long (maximum is 255 characters).")
      end
    end
  end

  it 'survives an unreachable agent service, and turns Draft on with the next try' do
    stub_state(connected: true)
    stub_request(:put, inboxes_url).to_timeout
    create_widget

    expect(response).to have_http_status(:created)
    expect(response.parsed_body).to include('created' => true, 'magpie_mode' => nil, 'magpie_problem' => no_answer)
    first = made_inbox
    expect(response.parsed_body['script']).to include(first.channel.website_token)

    stub_mode
    create_widget

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include(
      'inbox' => { 'id' => first.id, 'name' => first.name }, 'created' => false, 'magpie_mode' => 'draft', 'magpie_problem' => nil
    )
    expect(first.reload.agent_bot_inbox.settings['mode']).to eq('draft')
  end

  it 'connects the account first if needed' do
    stub_request(:get, %r{/internal/accounts/\d+\z}).to_return(
      { status: 200, headers: json, body: { connected: false }.to_json }, { status: 200, headers: json, body: { connected: true }.to_json }
    )
    connect = stub_connect
    stub_mode

    create_widget

    expect(response.parsed_body['magpie_mode']).to eq('draft')
    expect(connect).to have_been_requested.once
  end

  it 'keeps the widget when another request never finishes connecting the account' do
    while_connecting(account) { create_widget }

    expect(response).to have_http_status(:created)
    expect(response.parsed_body).to include('created' => true, 'magpie_mode' => nil, 'magpie_problem' => no_answer)
  end

  it "passes on the agent service's refusal when it's a sentence for a person" do
    stub_state(connected: true)
    problems = {
      [422, 'Your plan has no room for another channel.'] =>
        "The widget is there, but Magpie's mode isn't known or on yet. Magpie AI said: Your plan has no room for another channel.",
      [422, 'invalid request'] => no_answer,
      [409, 'not connected'] => no_answer
    }

    problems.each do |(status, error), problem|
      stub_request(:put, inboxes_url).to_return(status: status, headers: json, body: { error: error }.to_json)
      create_widget

      expect(response.parsed_body).to include('magpie_mode' => nil, 'magpie_problem' => problem)
    end
  end

  it 'refuses another account' do
    others = [create(:account), create(:account_user, user: user, account: create(:account), role: :agent).account,
              connected_account('Suspended').tap(&:suspended!)]

    [*others.map(&:id), 0].each do |account_id|
      expect { create_widget(account_id: account_id) }.not_to change(Inbox, :count)
      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body).to eq('error' => "You can't manage this account with this connection.")
    end
  end

  it 'refuses an account whose trial has ended, as the rest of its API does' do
    account.create_billing!(trial_ends_at: 1.day.ago)

    expect { with_modified_env(BILLING_STRIPE_SECRET_KEY: 'sk_test_magpie') { create_widget } }.not_to change(Inbox, :count)
    expect(response).to have_http_status(:payment_required)
    expect(response.parsed_body).to eq('error' => 'Your trial has ended. An administrator can choose a plan in Settings → Billing.')
  end

  context 'without magpie:manage' do
    let(:scopes) { 'magpie:read magpie:suggest' }

    it 'needs the scope' do
      expect { create_widget }.not_to change(Inbox, :count)
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body).to eq('error' => "This connection can't make changes in your accounts. Connect your AI app again to allow it.")
    end
  end

  # Each request gets its own database connection, so what they save is really committed and has to be cleaned up.
  describe 'two retries at once' do
    self.use_transactional_tests = false

    let!(:set_mode) { stub_mode.with { sleep 0.5 } }

    before do
      stub_state(connected: true)
      # Long enough for the second request to look for the widget before the first one has made it.
      allow(Channel::WebWidget).to receive(:new).and_wrap_original do |build, *attributes, &block|
        sleep 0.5
        build.call(*attributes, &block)
      end
    end

    after do
      inboxes = account.inboxes.to_a
      AccessToken.where(owner: [user, *account.agent_bots]).delete_all
      [InboxMember, WorkingHour, AgentBotInbox].each { |model| model.where(inbox: inboxes).delete_all }
      [Inbox, Channel::WebWidget, AgentBot, NotificationSetting, AccountUser].each { |model| model.where(account: account).delete_all }
      account.destroy!
      access_token.application.destroy!
      user.destroy!
    end

    it 'answers the same widget to both, with Draft turned on once' do
      headers = mcp_headers
      answers = Array.new(2) do
        Thread.new do
          session = open_session
          session.post("/internal/mcp/accounts/#{account.id}/chat_widgets", params: { website_url: website }, headers: headers, as: :json)
          session.response.parsed_body
        end
      end.map(&:value)

      expect(answers.pluck('created')).to contain_exactly(true, false)
      expect(answers.map { |answer| answer['inbox']['id'] }).to eq([account.inboxes.sole.id] * 2)
      expect(answers.pluck('magpie_mode')).to eq(%w[draft draft])
      expect(set_mode).to have_been_requested.once
      expect(AgentBotInbox.where(inbox: account.inboxes).count).to eq(1)
    end
  end
end
