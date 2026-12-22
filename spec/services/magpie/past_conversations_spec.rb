require 'rails_helper'

RSpec.describe Magpie::PastConversations do
  subject(:recent) { described_class.new(account).recent(limit: 10) }

  let(:account) { create(:account) }
  let(:inbox) { create(:inbox, account: account) }
  let(:teammate) { create(:user, account: account, email: 'priya@example.com') }

  def say(conversation, type, content, sender: nil, **)
    create(:message, account: conversation.account, inbox: conversation.inbox, conversation: conversation, message_type: type,
                     content: content, sender: sender, **)
  end

  # A new customer message reopens a conversation and moves its last activity, so both are set after the talking.
  def conversation_with(status: :resolved, last_activity_at: 1.day.ago)
    create(:conversation, account: account, inbox: inbox).tap do |conversation|
      yield conversation
      conversation.update_columns(status: status, last_activity_at: last_activity_at) # rubocop:disable Rails/SkipsModelValidations
    end
  end

  def answered(content = 'Refunds take 5 days.', **)
    conversation_with(**) do |conversation|
      say(conversation, :incoming, 'Where is my refund?', sender: conversation.contact)
      say(conversation, :outgoing, content, sender: teammate)
      yield conversation if block_given?
    end
  end

  it 'keeps the last 90 days of resolved conversations' do
    older = answered(last_activity_at: 89.days.ago)
    newer = answered(last_activity_at: 1.day.ago)
    answered(last_activity_at: 91.days.ago)
    answered(status: :open)

    expect(recent.pluck(:id)).to eq([newer.display_id, older.display_id])
    expect(recent.first[:messages]).to eq([{ role: 'customer', content: 'Where is my refund?' },
                                           { role: 'agent', content: 'Refunds take 5 days.' }])
  end

  # The dashboard links a conversation by the number people see, which counts from 1 in every account.
  it 'gives the number people see for each conversation' do
    create_list(:conversation, 2)
    conversation = answered

    expect(conversation.display_id).not_to eq(conversation.id)
    expect(recent.pluck(:id)).to eq([conversation.display_id])
  end

  it 'leaves out private notes, bot messages and empty messages' do
    answered do |conversation|
      say(conversation, :outgoing, 'VIP, be careful', sender: teammate, private: true)
      say(conversation, :outgoing, 'I am a bot', sender: create(:agent_bot))
      say(conversation, :activity, 'Priya resolved this')
      say(conversation, :outgoing, '  ', sender: teammate)
    end

    expect(recent.first[:messages].pluck(:content)).to eq(['Where is my refund?', 'Refunds take 5 days.'])
  end

  it 'drops a conversation no teammate answered' do
    conversation_with do |conversation|
      say(conversation, :incoming, 'Anyone?', sender: conversation.contact)
      say(conversation, :outgoing, 'I am a bot', sender: create(:agent_bot))
    end

    expect(recent).to eq([])
  end

  it 'keeps the newest 20 messages cut at 2,000 characters' do
    conversation_with do |conversation|
      22.times { |index| say(conversation, :outgoing, "Reply #{index}", sender: teammate, created_at: (30 - index).minutes.ago) }
      say(conversation, :outgoing, 'a' * 2_500, sender: teammate)
    end

    messages = recent.first[:messages]
    expect(messages.length).to eq(20)
    expect(messages.first[:content]).to eq('Reply 3')
    expect(messages.last[:content]).to eq('a' * 2_000)
  end

  # The agent service counts UTF-16 units, where an emoji is two, and refuses the whole request over the limit.
  it 'counts characters the way the agent does and never splits an emoji' do
    answered("a#{'😀' * 1_500}")

    expect(recent.first[:messages].last[:content]).to eq("a#{'😀' * 999}")
  end

  it 'stays inside the account and the limit' do
    other = create(:account)
    elsewhere = create(:conversation, account: other, inbox: create(:inbox, account: other), status: :resolved)
    say(elsewhere, :outgoing, 'Not yours', sender: create(:user, account: other, email: 'bo@example.com'))
    3.times { |index| answered(last_activity_at: (index + 1).days.ago) }

    found = described_class.new(account).recent(limit: 2)

    expect(found.length).to eq(2)
    expect(found.to_json).not_to include('Not yours')
  end

  it 'makes two queries' do
    3.times { answered }
    account.reload
    queries = []
    counter = ->(*, payload) { queries << payload[:sql] unless payload[:name].in?(%w[SCHEMA TRANSACTION]) }

    ActiveSupport::Notifications.subscribed(counter, 'sql.active_record') { recent }

    expect(queries.length).to eq(2)
  end
end
