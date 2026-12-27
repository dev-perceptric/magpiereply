require 'rails_helper'

RSpec.describe Shopify::CustomerPrivacyJob do
  let(:account) { create(:account, name: 'Tidewell') }
  let(:agent_url) { 'http://agent-api:8080' }
  let(:env) { { MAGPIE_AGENT_URL: agent_url, MAGPIE_AGENT_KEY: 'k' * 40, SMTP_ADDRESS: 'smtp.example.com', FRONTEND_URL: 'https://app.example.com' } }
  let(:json) { { 'Content-Type' => 'application/json' } }
  let(:shop) { 'acme.myshopify.com' }
  let(:customer) { { 'id' => 191_167, 'email' => 'Kim@Example.com', 'phone' => '+15556251199' } }
  let(:inbox) { create(:inbox, account: account, name: 'Website') }
  let!(:contact) { create(:contact, account: account, name: 'Kim Lee', email: 'kim@example.com', custom_attributes: { plan: 'Pro' }) }
  let!(:conversation) { create(:conversation, account: account, inbox: inbox, contact: contact) }
  let(:internal) { "#{agent_url}/internal/accounts/#{account.id}/shopify" }
  let(:mails) { ActionMailer::Base.deliveries }

  around do |example|
    previous = Shopify::PrivacyMailer.delivery_method
    Shopify::PrivacyMailer.delivery_method = :test
    example.run
  ensure
    Shopify::PrivacyMailer.delivery_method = previous
  end

  before do
    create(:user, :administrator, account: account, email: 'owner@example.com')
    create(:user, account: account, role: :agent, email: 'agent@example.com')
    create(:message, account: account, inbox: inbox, conversation: conversation, sender: contact, content: 'Where is my mug?')
    create(:message, account: account, inbox: inbox, conversation: conversation, message_type: :outgoing, private: true, content: 'Seems upset')
    mails.clear
  end

  def perform(topic, details = customer, environment: env)
    with_modified_env(**environment) { described_class.new.perform(account.id, topic, shop, details) }
  end

  def stub_agent(path, body)
    stub_request(:post, "#{internal}/#{path}").to_return(status: 200, headers: json, body: body.to_json)
  end

  describe 'customers/redact' do
    it "clears Magpie's records, keeps the team's conversations and tells the admins" do
      other = create(:conversation, account: account, inbox: inbox)
      redact = stub_agent('customer-redact', { conversation_ids: [conversation.display_id] })

      perform('customers/redact')

      expect(redact.with(body: { email: 'kim@example.com', conversation_ids: [conversation.display_id] }.to_json)).to have_been_requested.once
      expect(Contact.exists?(contact.id)).to be(true)
      expect(Conversation.where(id: [conversation.id, other.id]).count).to eq(2)
      expect(mails.map(&:to)).to eq([['owner@example.com']])
      expect(mails.last.subject).to include('deleted')
      expect(mails.last.body.to_s).to include('kim@example.com', shop, "https://app.example.com/app/accounts/#{account.id}/contacts/#{contact.id}")
    end

    it 'finds the customer by phone too' do
      by_phone = create(:contact, account: account, email: nil, phone_number: '+15556251199')
      second = create(:conversation, account: account, inbox: inbox, contact: by_phone)
      redact = stub_agent('customer-redact', { conversation_ids: [] })

      perform('customers/redact')

      expect(redact.with { |sent| JSON.parse(sent.body)['conversation_ids'].sort == [conversation.display_id, second.display_id].sort })
        .to have_been_requested.once
    end

    it 'never matches contacts without an email or phone when Shopify sends neither' do
      create(:contact, account: account, email: nil, phone_number: nil)
      redact = stub_agent('customer-redact', { conversation_ids: [] })

      perform('customers/redact', { 'id' => 191_167 })

      expect(redact.with(body: { email: nil, conversation_ids: [] }.to_json)).to have_been_requested.once
      expect(mails.last.body.to_s).to include('191167').and include("didn't find")
    end

    it 'deletes the Ask Magpie threads that read their chats' do
      person = create(:user, account: account)
      about, other = [conversation.display_id, conversation.display_id + 100].map do |number|
        thread = Magpie::StaffThread.create!(account: account, user: person, title: 'Orders')
        thread.messages.create!(message_type: :assistant, message: { content: 'They ordered a mug.', chats: [number] })
        thread
      end
      stub_agent('customer-redact', { conversation_ids: [] })
      perform('customers/redact')
      expect(Magpie::StaffThread.where(id: [about.id, other.id])).to contain_exactly(other)
    end

    it 'forgets what Magpie remembered about them' do
      contact.magpie_memories.create!(account: account, content: 'Uses the Pro plan')
      kept = create(:contact, account: account).magpie_memories.create!(account: account, content: 'Prefers email')
      stub_agent('customer-redact', { conversation_ids: [] })
      perform('customers/redact')
      expect(Magpie::Memory.all).to contain_exactly(kept)
    end

    it 'does not touch another account with the same customer' do
      elsewhere = create(:contact, email: 'kim@example.com')
      stub_agent('customer-redact', { conversation_ids: [] })
      perform('customers/redact')
      expect(mails.last.body.to_s).not_to include("/contacts/#{elsewhere.id}")
    end
  end

  describe 'customers/data_request' do
    let(:orders) { { orders: [{ name: '#1042', total: '54.00 USD' }] } }

    it 'emails the admins a file with the contact, the messages and the order lookups' do
      proven = create(:conversation, account: account, inbox: inbox)
      create(:message, account: account, inbox: inbox, conversation: proven, content: 'It is me, Kim')
      stub_agent('customer-data', { conversation_ids: [conversation.display_id, proven.display_id],
                                    lookups: [{ conversation_id: conversation.display_id, at: '2026-12-01T10:00:00.000Z', result: orders }] })

      perform('customers/data_request')

      expect(mails.map(&:to)).to eq([['owner@example.com']])
      file = mails.last.attachments.first
      expect(file.filename).to eq('customer-data.txt')
      text = file.body.decoded.force_encoding('UTF-8')
      expect(text).to include('Kim Lee', 'kim@example.com', 'Pro', 'Where is my mug?', 'It is me, Kim', '#1042', '54.00 USD')
      expect(text).not_to include('Seems upset')
      expect(mails.last.text_part.body.to_s).to include('kim@example.com', shop)
    end

    it 'says so when there is nothing to hand over, with no file' do
      stub_agent('customer-data', { conversation_ids: [], lookups: [] })
      perform('customers/data_request', { 'email' => 'stranger@example.com' })
      expect(mails.last.attachments).to be_empty
      expect(mails.last.body.to_s).to include('stranger@example.com').and include("didn't find")
    end

    it 'works where Magpie AI is not set up' do
      perform('customers/data_request', environment: env.merge(MAGPIE_AGENT_URL: nil, MAGPIE_AGENT_KEY: nil))
      expect(mails.last.attachments.first.body.decoded).to include('Where is my mug?')
    end
  end

  it 'deletes first, then fails so the job runs again, when the email cannot be sent' do
    redact = stub_agent('customer-redact', { conversation_ids: [] })
    expect { perform('customers/redact', environment: env.merge(SMTP_ADDRESS: nil)) }.to raise_error(described_class::EmailNotSetUp)
    expect(redact).to have_been_requested.once

    allow_any_instance_of(Mail::TestMailer).to receive(:deliver!).and_raise(Net::SMTPFatalError, 'rejected') # rubocop:disable RSpec/AnyInstance
    expect { perform('customers/redact') }.to raise_error(Net::SMTPFatalError)
  end

  it 'does nothing for an account that is gone' do
    with_modified_env(**env) { described_class.new.perform(0, 'customers/redact', shop, customer) }
    expect(mails).to be_empty
  end
end
