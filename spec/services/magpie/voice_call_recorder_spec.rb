require 'rails_helper'

RSpec.describe Magpie::VoiceCallRecorder do
  let(:account) { create(:account) }
  let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
  let(:call) do
    {
      call_id: 12, agent_name: 'Riley', caller: '+14155550123', caller_name: 'Maya', seconds: 94, summary: 'Asked about an order.',
      needs_reply: true, message: { text: 'Please call back.', phone: '+14155550123' },
      transcript: [{ who: 'agent', text: 'Hello.' }, { who: 'caller', text: 'Where is my order?' }]
    }
  end

  def record(changes = {})
    described_class.new(account: account, bot: bot, call: call.merge(changes)).perform
  end

  it 'adds the call as a conversation with the caller' do
    conversation = record

    expect(conversation.contact).to have_attributes(name: 'Maya', phone_number: '+14155550123')
    expect(conversation.messages.where(private: false).order(:id).pluck(:message_type, :content))
      .to eq([['outgoing', 'Hello.'], ['incoming', 'Where is my order?']])
    note = conversation.messages.find_by(private: true).content
    expect(note).to include('Call with Riley · 1:34', 'Please call back.', "/app/accounts/#{account.id}/ai-agent/calls/12")
    expect(conversation.reload).to be_open
  end

  it 'counts as one AI conversation' do
    messages = record.messages.where(private: false).order(:id)
    expect(messages.map { |message| message.content_attributes['magpie_answer'] }).to eq([true, nil])
  end

  it 'adds the same call once, and keeps one inbox and one contact for later calls' do
    first = record
    expect(record).to eq(first)
    second = record(call_id: 13)

    expect(second.inbox).to eq(first.inbox)
    expect(second.contact).to eq(first.contact)
    expect(account.conversations.count).to eq(2)
  end

  it 'resolves a call that needs no one' do
    expect(record(needs_reply: false, message: nil).reload).to be_resolved
  end

  it 'keeps callers who hide their number apart' do
    contacts = [record(caller: 'anonymous', caller_name: ''), record(caller: '', caller_name: '', call_id: 13)].map(&:contact)
    expect(contacts.uniq.size).to eq(2)
    expect(contacts.map(&:name)).to all(eq('Unknown caller'))
  end

  it "turns replies off, because a finished call can't be answered" do
    expect(record.can_reply?).to be(false)
  end
end
