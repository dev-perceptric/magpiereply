require 'rails_helper'

RSpec.describe Magpie::StaffChange do
  let(:account) { create(:account) }
  let(:person) { create(:user, account: account, role: :agent) }
  let(:inbox) { create(:inbox, account: account) }
  let(:chats) { create_list(:conversation, 2, account: account, inbox: inbox) }
  let(:thread) { Magpie::StaffThread.create!(account: account, user: person, title: 'Tidy up') }

  before { create(:inbox_member, inbox: inbox, user: person) }

  def propose(action, **input)
    message = described_class.card(chats, { action: action, **input }.stringify_keys, person)
    thread.messages.create!(message_type: :assistant_approval, message: message)
  end

  def approve(card)
    perform_enqueued_jobs(only: Magpie::StaffChangeJob) { described_class.new(card).approve }
  end

  it 'changes every chat on the card as that person, then says so' do
    card = propose('set_priority', priority: 'high')
    expect(approve(card)).to be(true)

    expect(chats.map { |chat| chat.reload.priority }).to eq(%w[high high])
    expect(card.reload.message.dig('approval', 'progress')).to include('applied' => 2, 'not_changed' => 0, 'finished' => true)
    expect(thread.messages.last.content).to include('All 2 chats')
    expect(Current.user).to be_nil
  end

  it 'makes each kind of change' do
    label = create(:label, account: account, title: 'refund')
    team = create(:team, account: account, name: 'billing')
    approve(propose('add_labels', labels: ['Refund']))
    approve(propose('assign_team', team: 'Billing'))
    approve(propose('assign_agent', agent: 'me'))
    approve(propose('add_private_note', text: 'Check this'))
    approve(propose('send_reply', text: 'It shipped.'))
    approve(propose('set_status', status: 'resolved'))

    chat = chats.first.reload
    expect(chat).to have_attributes(cached_label_list: label.title, team: team, assignee: person, status: 'resolved')
    written = chat.messages.outgoing.reorder(:id)
    expect(written.pluck(:content, :private, :sender_id)).to eq([['Check this', true, person.id], ['It shipped.', false, person.id]])
  end

  it 'leaves out a chat the person can no longer see' do
    card = propose('set_priority', priority: 'low')
    chats.last.update!(inbox: create(:inbox, account: account))
    approve(card)

    expect(chats.last.reload.priority).to be_nil
    progress = card.reload.message.dig('approval', 'progress')
    expect(progress).to include('applied' => 1, 'not_changed' => 1)
    expect(progress['not_changed_targets'].first['url']).to end_with("/conversations/#{chats.last.display_id}")
  end

  it 'never sends a reply twice when the job runs again' do
    card = propose('send_reply', text: 'Hi')
    approve(card)
    described_class.new(card.reload).carry_out
    # As if the server stopped halfway through the first chat.
    halfway = propose('send_reply', text: 'Hello')
    halfway.update!(message: halfway.message.deep_merge('change' => { 'chats' => { chats.first.display_id.to_s => 'started' } }))
    described_class.new(halfway).carry_out

    expect(chats.first.messages.outgoing.pluck(:content)).to eq(['Hi'])
    expect(chats.last.messages.outgoing.pluck(:content)).to contain_exactly('Hi', 'Hello')
  end

  it 'counts one decision, inside 5 minutes' do
    card = propose('set_priority', priority: 'low')
    travel(6.minutes) { expect(described_class.new(card).approve).to be(false) }
    expect(card.reload.message.dig('approval', 'status')).to eq('expired')

    card = propose('set_priority', priority: 'low')
    expect(described_class.new(card).reject).to be(true)
    expect(described_class.new(card).approve).to be(false)
    expect(chats.first.reload.priority).to be_nil
  end

  it 'refuses what the account does not have, before showing a card' do
    outsider = create(:user, account: account, role: :agent)
    [['add_labels', { labels: ['nope'] }], ['assign_team', { team: 'nope' }], ['assign_agent', { agent: outsider.email }],
     ['set_status', { status: 'gone' }], ['send_reply', { text: ' ' }], ['delete', {}]].each do |action, input|
      expect { propose(action, **input) }.to raise_error(Magpie::StaffTools::Refused)
    end
  end
end
