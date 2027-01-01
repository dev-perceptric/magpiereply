require 'rails_helper'

RSpec.describe Magpie::WaitingCustomersJob do
  let(:account) { create(:account) }
  let(:inbox) { create(:inbox, account: account) }
  let(:bot) { create(:agent_bot, account: account, name: 'Magpie AI') }
  let(:conversation) { create(:conversation, account: account, inbox: inbox, status: :pending) }

  before { create(:agent_bot_inbox, inbox: inbox, agent_bot: bot) }

  def customer_writes(chat, waiting_for:)
    create(:message, conversation: chat, account: account, inbox: chat.inbox, message_type: :incoming, content: 'Hello?')
    chat.update!(waiting_since: waiting_for.ago)
  end

  it 'gives the team a chat Magpie never answered, with a note' do
    customer_writes(conversation, waiting_for: 11.minutes)

    described_class.perform_now

    expect(conversation.reload).to be_open
    note = conversation.messages.where(private: true).last
    expect(note.content).to eq("The customer has waited 10 minutes and Magpie hasn't answered, so this chat is yours.")
  end

  it 'leaves chats alone that waited a few minutes, or for days' do
    old = create(:conversation, account: account, inbox: inbox, status: :pending)
    customer_writes(conversation, waiting_for: 5.minutes)
    customer_writes(old, waiting_for: 4.days)

    described_class.perform_now

    expect([conversation.reload, old.reload]).to all(be_pending)
  end

  it 'leaves a chat alone where Magpie had the last word' do
    customer_writes(conversation, waiting_for: 11.minutes)
    create(:message, conversation: conversation, account: account, inbox: inbox, message_type: :outgoing, sender: bot, content: 'Yes, we do.')
    conversation.update!(waiting_since: 11.minutes.ago)

    described_class.perform_now

    expect(conversation.reload).to be_pending
  end

  it "leaves another bot's chats alone" do
    bot.update_column(:name, 'Order bot') # rubocop:disable Rails/SkipsModelValidations
    customer_writes(conversation, waiting_for: 11.minutes)

    described_class.perform_now

    expect(conversation.reload).to be_pending
  end

  it 'helps the other customers when one chat fails' do
    broken = create(:conversation, account: account, inbox: inbox, status: :pending)
    customer_writes(broken, waiting_for: 20.minutes)
    customer_writes(conversation, waiting_for: 11.minutes)
    allow_any_instance_of(Conversation).to receive(:bot_handoff!).and_wrap_original do |original, *args| # rubocop:disable RSpec/AnyInstance
      raise 'broken chat' if original.receiver.id == broken.id

      original.call(*args)
    end

    described_class.perform_now

    expect(conversation.reload).to be_open
  end
end
