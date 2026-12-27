require 'rails_helper'

RSpec.describe Magpie::StaffTools do
  let(:account) { create(:account) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:inbox) { create(:inbox, account: account, name: 'Website') }
  let(:open_chat) { create(:conversation, account: account, inbox: inbox, waiting_since: 1.hour.ago) }
  let(:tools) { described_class.new(account: account, user: admin, conversation: open_chat) }

  def found(input)
    tools.call('find_chats', input.stringify_keys)[:chats].pluck(:chat)
  end

  it "finds the customer's earlier chats, closed ones included" do
    earlier = create(:conversation, account: account, inbox: inbox, contact: open_chat.contact, status: :resolved)
    create(:conversation, account: account, inbox: inbox)
    expect(found(same_customer: true)).to contain_exactly(open_chat.display_id, earlier.display_id)
  end

  it 'lists who waited longest first' do
    longest = create(:conversation, account: account, waiting_since: 5.hours.ago)
    create(:conversation, account: account, waiting_since: nil).update!(waiting_since: nil)
    open_chat.update!(waiting_since: 1.hour.ago)
    longest.update!(waiting_since: 5.hours.ago)
    expect(found(waiting_for_reply: true)).to eq([longest.display_id, open_chat.display_id])
  end

  it 'filters by words, label, inbox, team and person' do
    team = create(:team, account: account, name: 'Billing')
    create(:team_member, team: team, user: admin)
    chat = create(:conversation, account: account, inbox: inbox, team: team, assignee: admin)
    chat.add_labels(['refund'])
    create(:message, conversation: chat, account: account, content: 'I want 100% of it back')
    open_chat

    [{ words: '100% of' }, { label: 'Refund' }, { team: 'billing' }, { assigned_to: 'me' }].each do |input|
      expect(found(input)).to eq([chat.display_id])
    end
    expect(found(inbox: 'website')).to contain_exactly(chat.display_id, open_chat.display_id)
    expect(tools.call('find_chats', { 'inbox' => 'Nope' })[:error]).to include('Website')
  end

  it "includes a team's chats outside the person's inboxes" do
    agent = create(:user, account: account, role: :agent)
    team = create(:team, account: account)
    create(:team_member, team: team, user: agent)
    chat = create(:conversation, account: account, team: team)
    open_chat
    expect(described_class.visible_to(agent, account)).to contain_exactly(chat)
  end
end
